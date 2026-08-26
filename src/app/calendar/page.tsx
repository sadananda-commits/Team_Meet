'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import Link from 'next/link';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { useMeetings } from '@/lib/hooks/useMeetings';
import { expandMeetingsToOccurrences } from '@/lib/recurrence';
import { MeetingCard } from '@/components/MeetingCard';
import { EmptyState } from '@/components/EmptyState';
import type { MeetingOccurrence } from '@/types/database';

type View = 'month' | 'week';

export default function CalendarPage() {
  const [view, setView] = useState<View>('month');
  const [anchor, setAnchor] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const { meetings, isLoading, error } = useMeetings('all');

  const rangeStart = view === 'month' ? startOfWeek(startOfMonth(anchor)) : startOfWeek(anchor);
  const rangeEnd = view === 'month' ? endOfWeek(endOfMonth(anchor)) : endOfWeek(anchor);

  const occurrences = useMemo(
    () => expandMeetingsToOccurrences(meetings, rangeStart, rangeEnd),
    [meetings, rangeStart, rangeEnd]
  );

  const occurrencesByDay = useMemo(() => {
    const map = new Map<string, MeetingOccurrence[]>();
    for (const occ of occurrences) {
      const key = format(new Date(occ.occurrence_start), 'yyyy-MM-dd');
      map.set(key, [...(map.get(key) ?? []), occ]);
    }
    return map;
  }, [occurrences]);

  const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });

  const goPrev = () => setAnchor((d) => (view === 'month' ? addMonths(d, -1) : addWeeks(d, -1)));
  const goNext = () => setAnchor((d) => (view === 'month' ? addMonths(d, 1) : addWeeks(d, 1)));
  const goToday = () => {
    setAnchor(new Date());
    setSelectedDay(new Date());
  };

  const selectedOccurrences = selectedDay ? occurrencesByDay.get(format(selectedDay, 'yyyy-MM-dd')) ?? [] : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-medium text-ink">Calendar</h1>
          <p className="text-sm text-slate">Recurring meetings appear automatically wherever their pattern falls.</p>
        </div>
        <Link href="/meetings/new" className="rounded-full bg-indigo px-4 py-2 text-sm font-medium text-white hover:bg-indigo-dim">
          Create meeting
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-slate hover:text-ink">
            ←
          </button>
          <button onClick={goToday} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-slate hover:text-ink">
            Today
          </button>
          <button onClick={goNext} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-slate hover:text-ink">
            →
          </button>
          <span className="ml-2 font-display text-base font-medium text-ink">{format(anchor, 'MMMM yyyy')}</span>
        </div>

        <div className="flex gap-1 rounded-full border border-line bg-white p-1">
          {(['month', 'week'] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={clsx(
                'rounded-full px-3 py-1.5 text-sm font-medium capitalize transition-colors',
                view === v ? 'bg-indigo-mist text-indigo' : 'text-slate hover:text-ink'
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-sm text-slate">Loading calendar…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!isLoading && !error && (
        <>
          <div className={clsx('grid gap-2', view === 'month' ? 'grid-cols-7' : 'grid-cols-7')}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-xs font-medium uppercase tracking-wide text-slate-light">
                {d}
              </div>
            ))}
            {days.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const dayOccurrences = occurrencesByDay.get(key) ?? [];
              const inCurrentPeriod = view === 'week' || isSameMonth(day, anchor);
              const isSelected = selectedDay && isSameDay(day, selectedDay);
              const isToday = isSameDay(day, new Date());

              return (
                <button
                  key={key}
                  onClick={() => setSelectedDay(day)}
                  className={clsx(
                    'flex min-h-[76px] flex-col items-start gap-1 rounded-lg border p-2 text-left transition-colors',
                    isSelected ? 'border-indigo bg-indigo-mist' : 'border-line bg-white hover:border-indigo/50',
                    !inCurrentPeriod && 'opacity-40'
                  )}
                >
                  <span
                    className={clsx(
                      'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                      isToday ? 'bg-indigo text-white' : 'text-ink'
                    )}
                  >
                    {format(day, 'd')}
                  </span>
                  {dayOccurrences.length > 0 && (
                    <span className="flex flex-wrap gap-1">
                      {dayOccurrences.slice(0, 3).map((_, i) => (
                        <span key={i} className="h-1.5 w-1.5 rounded-full bg-indigo" aria-hidden />
                      ))}
                      {dayOccurrences.length > 3 && <span className="text-[10px] text-slate-light">+{dayOccurrences.length - 3}</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-medium text-ink">
              {selectedDay ? format(selectedDay, 'EEEE, MMMM d') : 'Select a day'}
            </h2>
            {!selectedDay ? (
              <p className="text-sm text-slate">Click a day on the calendar to see its meetings.</p>
            ) : selectedOccurrences.length === 0 ? (
              <EmptyState
                title="Nothing scheduled this day"
                description="Create a meeting for this date, or pick another day."
                actionHref="/meetings/new"
                actionLabel="Create meeting"
              />
            ) : (
              <div className="flex flex-col gap-3">
                {selectedOccurrences.map((occ) => (
                  <MeetingCard key={`${occ.meeting.id}-${occ.occurrence_start}`} occurrence={occ} showDate={false} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
