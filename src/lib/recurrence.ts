import { RRule, type Options as RRuleOptions } from 'rrule';
import type { MeetingRecurrence, MeetingWithRecurrence, MeetingOccurrence } from '@/types/database';

const FREQUENCY_MAP = {
  daily: RRule.DAILY,
  weekly: RRule.WEEKLY,
  monthly: RRule.MONTHLY,
  // 'custom' currently means "weekly on specific days"; extend here if
  // future custom patterns (e.g. every N days) are added.
  custom: RRule.WEEKLY,
} as const;

const WEEKDAY_MAP = [RRule.SU, RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA];

function buildRRule(startDatetime: string, recurrence: MeetingRecurrence): RRule {
  const dtstart = new Date(startDatetime);

  const options: Partial<RRuleOptions> = {
    freq: FREQUENCY_MAP[recurrence.frequency],
    interval: recurrence.interval || 1,
    dtstart,
  };

  if (recurrence.days_of_week && recurrence.days_of_week.length > 0) {
    options.byweekday = recurrence.days_of_week.map((d) => WEEKDAY_MAP[d]);
  }

  if (recurrence.recurrence_end_date) {
    // Include the whole end day.
    const until = new Date(recurrence.recurrence_end_date);
    until.setHours(23, 59, 59, 999);
    options.until = until;
  }

  return new RRule(options);
}

/**
 * Expands a single meeting (recurring or one-time) into concrete occurrences
 * within [rangeStart, rangeEnd]. One-time meetings yield at most one
 * occurrence if their start falls in range.
 */
export function expandMeetingOccurrences(
  meeting: MeetingWithRecurrence,
  rangeStart: Date,
  rangeEnd: Date
): MeetingOccurrence[] {
  const durationMs = meeting.duration_minutes * 60_000;

  if (meeting.meeting_type === 'one_time' || !meeting.recurrence) {
    const start = new Date(meeting.start_datetime);
    if (start >= rangeStart && start <= rangeEnd) {
      return [
        {
          meeting,
          occurrence_start: start.toISOString(),
          occurrence_end: new Date(start.getTime() + durationMs).toISOString(),
        },
      ];
    }
    return [];
  }

  const rule = buildRRule(meeting.start_datetime, meeting.recurrence);
  const dates = rule.between(rangeStart, rangeEnd, true);

  return dates.map((date) => ({
    meeting,
    occurrence_start: date.toISOString(),
    occurrence_end: new Date(date.getTime() + durationMs).toISOString(),
  }));
}

/**
 * Expands a list of meetings into a flat, time-sorted list of occurrences.
 * Used by the Calendar and Dashboard ("upcoming meetings") views.
 */
export function expandMeetingsToOccurrences(
  meetings: MeetingWithRecurrence[],
  rangeStart: Date,
  rangeEnd: Date
): MeetingOccurrence[] {
  return meetings
    .flatMap((m) => expandMeetingOccurrences(m, rangeStart, rangeEnd))
    .sort((a, b) => new Date(a.occurrence_start).getTime() - new Date(b.occurrence_start).getTime());
}

/**
 * Returns the next occurrence of a meeting at or after `from` (defaults to
 * now). Used for "Meetings happening now" / "Join" logic and to compute
 * whether a recurring meeting is currently within its active window.
 */
export function getNextOccurrence(meeting: MeetingWithRecurrence, from: Date = new Date()): MeetingOccurrence | null {
  // Look a generous 2 years ahead; recurrence_end_date will cut this short
  // for meetings that have one.
  const rangeEnd = new Date(from.getTime() + 1000 * 60 * 60 * 24 * 365 * 2);
  const [next] = expandMeetingOccurrences(meeting, from, rangeEnd);
  return next ?? null;
}

/**
 * Whether "now" falls inside a currently-running occurrence (start <= now <= end),
 * or within a small grace window before start — used to decide if the
 * "Join Meeting" button should be active. Hostless: this has nothing to do
 * with who created the meeting.
 */
export function isOccurrenceJoinable(occurrence: MeetingOccurrence, now: Date = new Date(), graceMinutesBefore = 10): boolean {
  const start = new Date(occurrence.occurrence_start).getTime();
  const end = new Date(occurrence.occurrence_end).getTime();
  const graceStart = start - graceMinutesBefore * 60_000;
  return now.getTime() >= graceStart && now.getTime() <= end;
}
