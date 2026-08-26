'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { useMeetings, type MeetingsFilter } from '@/lib/hooks/useMeetings';
import { expandMeetingsToOccurrences } from '@/lib/recurrence';
import { MeetingCard } from '@/components/MeetingCard';
import { EmptyState } from '@/components/EmptyState';

type DayFilter = 'all' | 'today' | 'week';

const TABS: { key: MeetingsFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'recurring', label: 'Recurring' },
  { key: 'one_time', label: 'One-time' },
];

const DAY_TABS: { key: DayFilter; label: string }[] = [
  { key: 'all', label: 'Any time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
];

export default function MeetingsPage() {
  const [filter, setFilter] = useState<MeetingsFilter>('upcoming');
  const [dayFilter, setDayFilter] = useState<DayFilter>('all');
  const { meetings, isLoading, error } = useMeetings(filter);

  const occurrences = useMemo(() => {
    const now = new Date();
    let rangeStart = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 365); // wide enough to cover 'past'
    let rangeEnd = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 365);

    if (dayFilter === 'today') {
      rangeStart = new Date(now);
      rangeStart.setHours(0, 0, 0, 0);
      rangeEnd = new Date(now);
      rangeEnd.setHours(23, 59, 59, 999);
    } else if (dayFilter === 'week') {
      rangeStart = new Date(now);
      rangeEnd = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7);
    }

    return expandMeetingsToOccurrences(meetings, rangeStart, rangeEnd);
  }, [meetings, dayFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-medium text-ink">Meetings</h1>
        <p className="text-sm text-slate">Every meeting your account can see, one-time and recurring.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex flex-wrap gap-1 rounded-full border border-line bg-white p-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={clsx(
                'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                filter === tab.key ? 'bg-indigo-mist text-indigo' : 'text-slate hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1 rounded-full border border-line bg-white p-1">
          {DAY_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setDayFilter(tab.key)}
              className={clsx(
                'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                dayFilter === tab.key ? 'bg-indigo-mist text-indigo' : 'text-slate hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-sm text-slate">Loading meetings…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!isLoading && !error && (
        occurrences.length === 0 ? (
          <EmptyState
            title="No meetings match these filters"
            description="Try a different filter, or create a new meeting."
            actionHref="/meetings/new"
            actionLabel="Create meeting"
          />
        ) : (
          <div className="flex flex-col gap-3">
            {occurrences.map((occ) => (
              <MeetingCard key={`${occ.meeting.id}-${occ.occurrence_start}`} occurrence={occ} />
            ))}
          </div>
        )
      )}
    </div>
  );
}
