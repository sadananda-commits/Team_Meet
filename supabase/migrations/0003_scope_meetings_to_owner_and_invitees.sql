-- Fix: meetings set to "Anyone with the link" were showing up in every
-- signed-in user's Dashboard/Meetings/Calendar, not just the creator's.
--
-- "Anyone with the link" was only ever meant to describe *join*
-- permission (checked explicitly in /api/meetings/[id]/join, which uses
-- the service-role client and is untouched by this change) — not general
-- discoverability. This migration narrows the meetings_select policy so
-- browsing/listing only shows a meeting to: its creator, anyone
-- specifically invited to it, or (unchanged) any signed-in member for
-- meetings explicitly set to "Registered members only", which is the one
-- visibility level meant to be broadcast/discoverable.
--
-- Nothing about joining via a direct /meet/[roomName] link changes —
-- that path never relied on this policy in the first place.
--
-- Safe to run multiple times.

drop policy if exists "meetings_select" on public.meetings;

create policy "meetings_select" on public.meetings
  for select using (
    created_by = auth.uid()
    or public.is_meeting_invitee(meetings.id)
    or (visibility = 'members_only' and auth.role() = 'authenticated')
  );
