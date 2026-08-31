-- =========================================================
-- Remove the hard participant cap
-- =========================================================
-- 0001_init.sql created `meetings.max_participants` with
--   check (max_participants > 0 and max_participants <= 15)
-- and the join route (/api/meetings/[roomName]/join) enforced that same
-- 15-person ceiling in application code as well.
--
-- That combination is what caused meetings to get permanently stuck at
-- "15 / 15 participants" even when the room was empty: the active-count
-- query is scoped only to meeting_id, not to a specific occurrence, so for
-- a *recurring* meeting every participant who ever joined and whose
-- `left_at` never got set (crashed tab, force-quit app, lost network,
-- phone put to sleep before the "leave" beacon fired, etc.) stayed counted
-- forever, across every future day's occurrence, until the cap was hit and
-- every join was rejected with 409 meeting_full.
--
-- This migration drops the upper bound so the column can no longer block
-- anyone from joining. The application-layer cap check was removed in the
-- same change (see src/app/api/meetings/[id]/join/route.ts). The column is
-- kept for now as an informational value only.
alter table public.meetings
  drop constraint if exists meetings_max_participants_check;

alter table public.meetings
  add constraint meetings_max_participants_check check (max_participants > 0);

-- One-time cleanup: close out any already-stuck "active" participant rows
-- (left_at still null) that are obviously stale -- i.e. their meeting's
-- most recent possible occurrence has already ended. This does not touch
-- anyone genuinely in a call right now.
--
-- NOTE: this only catches occurrences the DB can compute cheaply for
-- one-time meetings. For recurring meetings (including
-- "daily-danish-news-paper-reading-session"), the app doesn't store
-- individual occurrence rows, so stale recurring-meeting participants
-- can't be safely identified by SQL alone -- see the accompanying message
-- for a manual query to inspect/clear those.
update public.meeting_participants p
set left_at = now(), total_duration = extract(epoch from (now() - p.joined_at))::int
from public.meetings m
where p.meeting_id = m.id
  and p.left_at is null
  and m.meeting_type = 'one_time'
  and m.start_datetime + (m.duration_minutes || ' minutes')::interval < now();
