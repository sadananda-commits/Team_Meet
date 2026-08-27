-- Fix: "infinite recursion detected in policy for relation meetings"
--
-- Cause: the meetings_select policy queried meeting_invitations directly,
-- and meeting_invitations' own policy (invitations_select) queries back
-- into meetings — a circular RLS check. This replaces the direct subquery
-- with a SECURITY DEFINER function, which bypasses RLS for its internal
-- query (Postgres never applies RLS to a table's owner), breaking the
-- cycle without changing who is actually allowed to see what.
--
-- Safe to run multiple times.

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

drop policy if exists "meetings_select" on public.meetings;

create policy "meetings_select" on public.meetings
  for select using (
    visibility = 'anyone_with_link'
    or (visibility = 'members_only' and auth.role() = 'authenticated')
    or created_by = auth.uid()
    or public.is_meeting_invitee(meetings.id)
  );
