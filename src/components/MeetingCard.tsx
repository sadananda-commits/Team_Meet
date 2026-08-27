'use client';

import Link from 'next/link';
import clsx from 'clsx';
import type { MeetingOccurrence } from '@/types/database';
import { formatOccurrenceTime, formatOccurrenceDate, formatDuration, recurrenceLabel } from '@/lib/format';
import { isOccurrenceJoinable } from '@/lib/recurrence';

interface MeetingCardProps {
  occurrence: MeetingOccurrence;
  showDate?: boolean;
}

export function MeetingCard({ occurrence, showDate = true }: MeetingCardProps) {
  const { meeting } = occurrence;
  const joinable = isOccurrenceJoinable(occurrence);
  const isRecurring = meeting.meeting_type === 'recurring' && meeting.recurrence;

  return (
    <div className="flex items-center gap-4 rounded-card border border-line bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      {/* Signature element: a live thread — a vertical connector marking a
          recurring series, tipped with a pulsing dot when this occurrence
          is happening right now. For one-time meetings, just a static dot. */}
      <div className="flex w-6 shrink-0 flex-col items-center self-stretch">
        <span
          className={clsx(
            'mt-1 h-2.5 w-2.5 rounded-full',
            joinable ? 'animate-pulse-live bg-live' : 'bg-line'
          )}
          aria-hidden
        />
        {isRecurring && <span className="mt-1 w-px flex-1 bg-line" aria-hidden />}
      </div>

      <Link href={`/meetings/${meeting.id}`} className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-display text-base font-medium text-ink hover:text-indigo">{meeting.title}</h3>
          {joinable && (
            <span className="shrink-0 rounded-full bg-live-mist px-2 py-0.5 text-xs font-medium text-live">Live now</span>
          )}
        </div>
        <p className="mt-0.5 text-sm text-slate">
          {showDate && <span>{formatOccurrenceDate(occurrence.occurrence_start, meeting.timezone)} · </span>}
          <span className="font-mono text-[13px]">{formatOccurrenceTime(occurrence.occurrence_start, meeting.timezone)}</span>
          <span> · {formatDuration(meeting.duration_minutes)}</span>
        </p>
        <p className="mt-0.5 text-xs text-slate-light">
          {isRecurring && meeting.recurrence
            ? recurrenceLabel(meeting.recurrence.frequency, meeting.recurrence.interval)
            : 'One-time meeting'}
          <span className="mx-1.5">·</span>
          <span className="font-mono">{meeting.room_name}</span>
        </p>
      </Link>

      <Link
        href={`/meet/${meeting.room_name}`}
        className={clsx(
          'shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors',
          joinable
            ? 'bg-indigo text-white hover:bg-indigo-dim'
            : 'bg-indigo-mist text-indigo hover:bg-indigo-mist/70'
        )}
      >
        Join
      </Link>
    </div>
  );
}
