'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useMeetings } from '@/lib/hooks/useMeetings';
import { useAuth } from '@/lib/hooks/useAuth';
import { expandMeetingsToOccurrences, isOccurrenceJoinable } from '@/lib/recurrence';
import { MeetingCard } from '@/components/MeetingCard';
import { EmptyState } from '@/components/EmptyState';

const RANGE_DAYS_AHEAD = 30;

export default function DashboardPage() {
  const { user } = useAuth();
  const { meetings, isLoading, error } = useMeetings('upcoming');

  const { happeningNow, upcoming, recentlyCompleted } = useMemo(() => {
    const now = new Date();
    const rangeStart = new Date(now.getTime() - 1000 * 60 * 60 * 24); // include recently-completed
    const rangeEnd = new Date(now.getTime() + 1000 * 60 * 60 * 24 * RANGE_DAYS_AHEAD);
    const occurrences = expandMeetingsToOccurrences(meetings, rangeStart, rangeEnd);

    const nowList = occurrences.filter((o) => isOccurrenceJoinable(o, now, 0));
    const upcomingList = occurrences.filter((o) => new Date(o.occurrence_start) > now && !isOccurrenceJoinable(o, now, 0));
    const recentList = occurrences
      .filter((o) => new Date(o.occurrence_end) < now)
      .sort((a, b) => new Date(b.occurrence_start).getTime() - new Date(a.occurrence_start).getTime());

    return { happeningNow: nowList, upcoming: upcomingList.slice(0, 6), recentlyCompleted: recentList.slice(0, 3) };
  }, [meetings]);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-medium text-ink">
          {user ? `Welcome back${user.user_metadata?.name ? `, ${user.user_metadata.name}` : ''}` : 'Welcome'}
        </h1>
        <p className="text-sm text-slate">Every scheduled call opens the moment the first person arrives — no host required.</p>
      </section>

      <section className="flex flex-wrap gap-3">
        <Link href="/meetings/new" className="rounded-full bg-indigo px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-dim">
          Create meeting
        </Link>
        <QuickJoin />
      </section>

      {isLoading && <p className="text-sm text-slate">Loading meetings…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!isLoading && !error && (
        <>
          {happeningNow.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-medium text-ink">Happening now</h2>
              <div className="flex flex-col gap-3">
                {happeningNow.map((occ) => (
                  <MeetingCard key={`${occ.meeting.id}-${occ.occurrence_start}`} occurrence={occ} />
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-medium text-ink">Upcoming meetings</h2>
              <Link href="/calendar" className="text-sm font-medium text-indigo hover:text-indigo-dim">
                View calendar
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState
                title="Nothing scheduled yet"
                description="Create a recurring or one-time meeting and share the link with your team."
                actionHref="/meetings/new"
                actionLabel="Create meeting"
              />
            ) : (
              <div className="flex flex-col gap-3">
                {upcoming.map((occ) => (
                  <MeetingCard key={`${occ.meeting.id}-${occ.occurrence_start}`} occurrence={occ} />
                ))}
              </div>
            )}
          </section>

          {recentlyCompleted.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-medium text-ink">Recently completed</h2>
              <div className="flex flex-col gap-3 opacity-70">
                {recentlyCompleted.map((occ) => (
                  <MeetingCard key={`${occ.meeting.id}-${occ.occurrence_start}`} occurrence={occ} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function QuickJoin() {
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const room = String(formData.get('room') ?? '').trim();
        if (room) window.location.href = `/meet/${room}`;
      }}
    >
      <input
        name="room"
        placeholder="Meeting link or name"
        className="w-48 rounded-full border border-line bg-white px-4 py-2.5 text-sm text-ink placeholder:text-slate-light focus:border-indigo"
      />
      <button
        type="submit"
        className="rounded-full border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink hover:border-indigo hover:text-indigo"
      >
        Quick join
      </button>
    </form>
  );
}
