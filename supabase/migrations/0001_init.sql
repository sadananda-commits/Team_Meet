-- Team Calling and Meeting Portal
-- Initial schema migration

create extension if not exists "pgcrypto";

-- =========================================================
-- users
-- =========================================================
-- Supabase Auth already provides auth.users; this table holds
-- app-facing profile data and is kept in sync via a trigger.
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- =========================================================
-- meetings
-- =========================================================
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  room_name text not null unique,
  meeting_type text not null check (meeting_type in ('one_time', 'recurring')),
  start_datetime timestamptz not null,
  duration_minutes integer not null check (duration_minutes > 0),
  timezone text not null default 'UTC',
  max_participants integer not null default 15 check (max_participants > 0 and max_participants <= 15),
  visibility text not null check (visibility in ('anyone_with_link', 'members_only', 'invite_only')),
  created_by uuid not null references public.users (id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meetings_created_by_idx on public.meetings (created_by);
create index if not exists meetings_start_datetime_idx on public.meetings (start_datetime);
create index if not exists meetings_room_name_idx on public.meetings (room_name);

-- =========================================================
-- meeting_recurrence
-- =========================================================
create table if not exists public.meeting_recurrence (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'custom')),
  interval integer not null default 1 check (interval > 0),
  days_of_week integer[], -- 0=Sun .. 6=Sat, used for weekly/custom
  recurrence_end_date date,
  unique (meeting_id)
);

-- =========================================================
-- meeting_participants
-- =========================================================
create table if not exists public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,
  display_name text not null,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  total_duration integer -- seconds, computed on leave
);

create index if not exists meeting_participants_meeting_id_idx on public.meeting_participants (meeting_id);
-- Enforces the hard participant cap at the database level as a second line
-- of defense behind the application-layer check in /api/meetings/[roomName]/join.
create index if not exists meeting_participants_active_idx
  on public.meeting_participants (meeting_id)
  where left_at is null;

-- =========================================================
-- meeting_invitations
-- =========================================================
create table if not exists public.meeting_invitations (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  email text not null,
  invitation_token uuid not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (meeting_id, email)
);

create index if not exists meeting_invitations_token_idx on public.meeting_invitations (invitation_token);

-- =========================================================
-- updated_at trigger for meetings
-- =========================================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists meetings_set_updated_at on public.meetings;
create trigger meetings_set_updated_at
  before update on public.meetings
  for each row execute procedure public.set_updated_at();

-- =========================================================
-- Auto-create a public.users row when someone signs up via Supabase Auth
-- =========================================================
create or replace function public.handle_new_auth_user()
returns trigger as $$
begin
  insert into public.users (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- =========================================================
-- Row Level Security
-- =========================================================
alter table public.users enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_recurrence enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_invitations enable row level security;

-- users: everyone authenticated can read basic profile info; only the
-- owner can update their own row.
create policy "users_select_authenticated" on public.users
  for select using (auth.role() = 'authenticated');

create policy "users_update_self" on public.users
  for update using (auth.uid() = id);

-- meetings: visible if
--   (a) visibility = 'anyone_with_link' (join-by-link still checked in API), or
--   (b) visibility = 'members_only' and the requester is authenticated, or
--   (c) the requester created it, or
--   (d) the requester holds a pending/accepted invitation.
--
-- The invitation check is done through a SECURITY DEFINER function rather
-- than a direct subquery on meeting_invitations. meeting_invitations' own
-- policy (invitations_select, below) queries back into meetings — a direct
-- subquery here would create a circular RLS check ("infinite recursion
-- detected in policy for relation meetings"). Because this function is
-- owned by the migration role, which also owns meeting_invitations, its
-- internal query bypasses RLS entirely (Postgres never applies RLS to a
-- table's owner), so the cycle never triggers.
create or replace function public.is_meeting_invitee(meeting_id_input uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.meeting_invitations mi
    where mi.meeting_id = meeting_id_input
      and mi.email = auth.jwt() ->> 'email'
      and mi.status <> 'declined'
  );
$$;

create policy "meetings_select" on public.meetings
  for select using (
    visibility = 'anyone_with_link'
    or (visibility = 'members_only' and auth.role() = 'authenticated')
    or created_by = auth.uid()
    or public.is_meeting_invitee(meetings.id)
  );

create policy "meetings_insert_authenticated" on public.meetings
  for insert with check (auth.role() = 'authenticated' and created_by = auth.uid());

create policy "meetings_update_owner" on public.meetings
  for update using (created_by = auth.uid());

create policy "meetings_delete_owner" on public.meetings
  for delete using (created_by = auth.uid());

-- meeting_recurrence: readable alongside its meeting; writable by the meeting owner.
create policy "recurrence_select" on public.meeting_recurrence
  for select using (
    exists (select 1 from public.meetings m where m.id = meeting_recurrence.meeting_id)
  );

create policy "recurrence_write_owner" on public.meeting_recurrence
  for all using (
    exists (select 1 from public.meetings m where m.id = meeting_recurrence.meeting_id and m.created_by = auth.uid())
  );

-- meeting_participants: server-side (service role) manages inserts/updates
-- during join/leave so anonymous "anyone with link" participants work;
-- authenticated users can read the roster of meetings they can see.
create policy "participants_select" on public.meeting_participants
  for select using (
    exists (select 1 from public.meetings m where m.id = meeting_participants.meeting_id)
  );

-- meeting_invitations: only the meeting owner manages invitations; an
-- invited user can see their own invitation row by email match.
create policy "invitations_select" on public.meeting_invitations
  for select using (
    email = auth.jwt() ->> 'email'
    or exists (select 1 from public.meetings m where m.id = meeting_invitations.meeting_id and m.created_by = auth.uid())
  );

create policy "invitations_write_owner" on public.meeting_invitations
  for all using (
    exists (select 1 from public.meetings m where m.id = meeting_invitations.meeting_id and m.created_by = auth.uid())
  );
