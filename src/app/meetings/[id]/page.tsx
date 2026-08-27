'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMeeting } from '@/lib/hooks/useMeeting';
import { useAuth } from '@/lib/hooks/useAuth';
import { supabaseBrowser } from '@/lib/supabase/client';
import { formatDuration, recurrenceLabel } from '@/lib/format';
import { getNextOccurrence } from '@/lib/recurrence';
import { MeetingCard } from '@/components/MeetingCard';

const VISIBILITY_LABELS: Record<string, string> = {
  anyone_with_link: 'Anyone with the link',
  members_only: 'Registered members only',
  invite_only: 'Invitation only',
};

export default function MeetingDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { user } = useAuth();
  const { meeting, isLoading, error, refetch } = useMeeting(params.id);
  const [copied, setCopied] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  if (isLoading) return <p className="text-sm text-slate">Loading meeting…</p>;
  if (error || !meeting) return <p className="text-sm text-red-600">{error ?? 'Meeting not found.'}</p>;

  const isOwner = user?.id === meeting.created_by;
  const link = typeof window !== 'undefined' ? `${window.location.origin}/meet/${meeting.room_name}` : `/meet/${meeting.room_name}`;
  const nextOccurrence = getNextOccurrence(meeting);

  async function handleCopyLink() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCancel() {
    if (!meeting) return;
    if (!confirm('Delete this meeting? It will disappear from everyone\'s dashboard and the link will stop working. Past attendance records are kept for your own history.')) return;
    setIsCancelling(true);
    setCancelError(null);
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch(`/api/meetings/${meeting.id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? 'Failed to cancel meeting.');
      }
      router.push('/meetings');
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Failed to cancel meeting.');
      setIsCancelling(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <Link href="/meetings" className="text-sm font-medium text-indigo hover:text-indigo-dim">
          ← All meetings
        </Link>
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-medium text-ink">{meeting.title}</h1>
        {meeting.description && <p className="text-sm text-slate">{meeting.description}</p>}
      </div>

      {nextOccurrence && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-slate">Next occurrence</h2>
          <MeetingCard occurrence={nextOccurrence} />
        </section>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-card border border-line bg-white p-4 text-sm">
        <dt className="text-slate">Duration</dt>
        <dd className="text-ink">{formatDuration(meeting.duration_minutes)}</dd>

        <dt className="text-slate">Type</dt>
        <dd className="text-ink">
          {meeting.meeting_type === 'recurring' && meeting.recurrence
            ? recurrenceLabel(meeting.recurrence.frequency, meeting.recurrence.interval)
            : 'One-time'}
        </dd>

        <dt className="text-slate">Visibility</dt>
        <dd className="text-ink">{VISIBILITY_LABELS[meeting.visibility] ?? meeting.visibility}</dd>

        <dt className="text-slate">Max participants</dt>
        <dd className="text-ink">{meeting.max_participants}</dd>

        <dt className="text-slate">Timezone</dt>
        <dd className="text-ink">{meeting.timezone}</dd>
      </dl>

      <div className="flex flex-col gap-2 rounded-card border border-line bg-white p-4">
        <span className="text-sm font-medium text-ink">Meeting link</span>
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg bg-paper px-3 py-2 font-mono text-xs text-ink">{link}</code>
          <button
            onClick={handleCopyLink}
            className="shrink-0 rounded-full border border-line px-3 py-2 text-xs font-medium text-ink hover:border-indigo hover:text-indigo"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-xs text-slate-light">
          This link never changes, even for a recurring meeting — anyone authorized can open it and start the call themselves.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/meet/${meeting.room_name}`} className="rounded-full bg-indigo px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-dim">
          Join meeting
        </Link>
        {isOwner && meeting.is_active && (
          <Link
            href={`/meetings/${meeting.id}/edit`}
            className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink hover:border-indigo hover:text-indigo"
          >
            Edit meeting
          </Link>
        )}
        {isOwner && meeting.is_active && (
          <button
            onClick={handleCancel}
            disabled={isCancelling}
            className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-slate hover:border-red-300 hover:text-red-600 disabled:opacity-60"
          >
            {isCancelling ? 'Deleting…' : 'Delete meeting'}
          </button>
        )}
        {!meeting.is_active && <span className="text-sm text-slate-light">This meeting has been deleted.</span>}
      </div>
      {cancelError && <p className="text-sm text-red-600">{cancelError}</p>}
    </div>
  );
}
