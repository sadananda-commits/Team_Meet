'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';
import { AuthGate } from '@/components/AuthGate';
import { useAuth } from '@/lib/hooks/useAuth';
import { useMeeting } from '@/lib/hooks/useMeeting';
import { supabaseBrowser } from '@/lib/supabase/client';
import { COMMON_TIMEZONES, WEEKDAY_LABELS } from '@/lib/format';
import type { MeetingType, MeetingVisibility, RecurrenceFrequency } from '@/types/database';

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

const VISIBILITY_OPTIONS: { value: MeetingVisibility; label: string; description: string }[] = [
  { value: 'anyone_with_link', label: 'Anyone with the link', description: 'No account needed — the fastest way to get a team in.' },
  { value: 'members_only', label: 'Registered members only', description: 'Anyone with an account on this portal can join.' },
  { value: 'invite_only', label: 'Invitation only', description: 'Only people you invite by email can join.' },
];

export default function EditMeetingPage({ params }: { params: { id: string } }) {
  return (
    <AuthGate title="Sign in to edit this meeting" description="You'll get a magic link by email — no password needed.">
      <EditMeetingGate meetingId={params.id} />
    </AuthGate>
  );
}

/** Confirms the signed-in user actually owns this meeting before showing the form. */
function EditMeetingGate({ meetingId }: { meetingId: string }) {
  const { user } = useAuth();
  const { meeting, isLoading, error } = useMeeting(meetingId);

  if (isLoading) return <p className="text-sm text-slate">Loading meeting…</p>;
  if (error || !meeting) return <p className="text-sm text-red-600">{error ?? 'Meeting not found.'}</p>;

  if (user?.id !== meeting.created_by) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-card border border-line bg-white p-6 text-center">
        <h1 className="font-display text-lg font-medium text-ink">Only the organizer can edit this meeting</h1>
        <Link href={`/meetings/${meetingId}`} className="text-sm font-medium text-indigo hover:text-indigo-dim">
          ← Back to meeting details
        </Link>
      </div>
    );
  }

  return <EditMeetingForm meeting={meeting} />;
}

function EditMeetingForm({ meeting }: { meeting: NonNullable<ReturnType<typeof useMeeting>['meeting']> }) {
  const router = useRouter();

  const [title, setTitle] = useState(meeting.title);
  const [description, setDescription] = useState(meeting.description ?? '');
  const [date, setDate] = useState(() => formatInTimeZone(new Date(meeting.start_datetime), meeting.timezone, 'yyyy-MM-dd'));
  const [time, setTime] = useState(() => formatInTimeZone(new Date(meeting.start_datetime), meeting.timezone, 'HH:mm'));
  const [timezone, setTimezone] = useState(meeting.timezone);
  const [durationMinutes, setDurationMinutes] = useState(meeting.duration_minutes);
  const [maxParticipants, setMaxParticipants] = useState(meeting.max_participants);
  const [meetingType, setMeetingType] = useState<MeetingType>(meeting.meeting_type);
  const [visibility, setVisibility] = useState<MeetingVisibility>(meeting.visibility);

  const [frequency, setFrequency] = useState<RecurrenceFrequency>(meeting.recurrence?.frequency ?? 'weekly');
  const [interval, setInterval_] = useState(meeting.recurrence?.interval ?? 1);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(meeting.recurrence?.days_of_week ?? []);
  const [endDate, setEndDate] = useState(meeting.recurrence?.recurrence_end_date?.slice(0, 10) ?? '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleWeekday(day: number) {
    setDaysOfWeek((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) return setError('Title is required.');
    if (!date || !time) return setError('Date and start time are required.');
    if (meetingType === 'recurring' && frequency !== 'monthly' && daysOfWeek.length === 0) {
      return setError('Pick at least one day of the week for a recurring meeting.');
    }

    const localDateTime = `${date}T${time}:00`;
    const startDatetimeUtc = fromZonedTime(localDateTime, timezone);

    setIsSubmitting(true);
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const token = sessionData.session?.access_token;

      const res = await fetch(`/api/meetings/${meeting.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          start_datetime: startDatetimeUtc.toISOString(),
          duration_minutes: durationMinutes,
          timezone,
          max_participants: maxParticipants,
          meeting_type: meetingType,
          visibility,
          recurrence:
            meetingType === 'recurring'
              ? {
                  frequency,
                  interval,
                  days_of_week: frequency !== 'monthly' ? daysOfWeek : undefined,
                  recurrence_end_date: endDate || undefined,
                }
              : undefined,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? 'Failed to save changes.');
      }

      router.push(`/meetings/${meeting.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl flex-col gap-8">
      <div>
        <Link href={`/meetings/${meeting.id}`} className="text-sm font-medium text-indigo hover:text-indigo-dim">
          ← Back to meeting details
        </Link>
        <h1 className="mt-2 font-display text-2xl font-medium text-ink">Edit meeting</h1>
        <p className="mt-1 text-sm text-slate">
          Changes apply immediately — anyone with the existing link is unaffected, since the link itself never changes here.
        </p>
      </div>

      <Field label="Meeting link" hint="The link can't be changed here, so anyone you've already shared it with keeps working.">
        <code className="block w-full rounded-lg bg-paper px-3 py-2 font-mono text-xs text-slate">/meet/{meeting.room_name}</code>
      </Field>

      <Field label="Title" required>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" maxLength={200} />
      </Field>

      <Field label="Description">
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="input resize-none"
          maxLength={2000}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Date" required>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
        <Field label="Start time" required>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input" />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Timezone" required>
          <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="input">
            {!COMMON_TIMEZONES.includes(timezone) && <option value={timezone}>{timezone}</option>}
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Duration">
          <select value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="input">
            {DURATION_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} hr`}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Maximum participants" hint="Up to 150, per the portal-wide cap.">
        <input
          type="number"
          min={1}
          max={150}
          value={maxParticipants}
          onChange={(e) => setMaxParticipants(Math.min(150, Math.max(1, Number(e.target.value))))}
          className="input w-24"
        />
      </Field>

      <Field label="Meeting type">
        <div className="flex gap-2 rounded-full border border-line bg-white p-1">
          {(['one_time', 'recurring'] as MeetingType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMeetingType(t)}
              className={clsx(
                'flex-1 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                meetingType === t ? 'bg-indigo-mist text-indigo' : 'text-slate hover:text-ink'
              )}
            >
              {t === 'one_time' ? 'One-time' : 'Recurring'}
            </button>
          ))}
        </div>
      </Field>

      {meetingType === 'recurring' && (
        <div className="flex flex-col gap-4 rounded-card border border-line bg-white p-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Repeats">
              <select value={frequency} onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)} className="input">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
            <Field label="Every" hint={`${frequency === 'daily' ? 'day(s)' : frequency === 'monthly' ? 'month(s)' : 'week(s)'}`}>
              <input
                type="number"
                min={1}
                max={52}
                value={interval}
                onChange={(e) => setInterval_(Math.max(1, Number(e.target.value)))}
                className="input"
              />
            </Field>
          </div>

          {frequency !== 'monthly' && (
            <Field label="Days of week" required>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_LABELS.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleWeekday(i)}
                    className={clsx(
                      'h-9 w-9 rounded-full border text-xs font-medium transition-colors',
                      daysOfWeek.includes(i) ? 'border-indigo bg-indigo-mist text-indigo' : 'border-line text-slate hover:text-ink'
                    )}
                  >
                    {label[0]}
                  </button>
                ))}
              </div>
            </Field>
          )}

          <Field label="Ends" hint="Optional — leave blank for no end date.">
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
          </Field>
        </div>
      )}

      <Field label="Visibility">
        <div className="flex flex-col gap-2">
          {VISIBILITY_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={clsx(
                'flex cursor-pointer items-start gap-3 rounded-card border p-3 transition-colors',
                visibility === opt.value ? 'border-indigo bg-indigo-mist' : 'border-line bg-white hover:border-indigo/50'
              )}
            >
              <input
                type="radio"
                name="visibility"
                checked={visibility === opt.value}
                onChange={() => setVisibility(opt.value)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium text-ink">{opt.label}</span>
                <span className="block text-xs text-slate">{opt.description}</span>
              </span>
            </label>
          ))}
        </div>
      </Field>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-full bg-indigo px-5 py-3 text-sm font-medium text-white hover:bg-indigo-dim disabled:opacity-60"
        >
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </button>
        <Link
          href={`/meetings/${meeting.id}`}
          className="rounded-full border border-line px-5 py-3 text-sm font-medium text-ink hover:border-indigo"
        >
          Cancel
        </Link>
      </div>

      <style jsx>{`
        .input {
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid #e4e6ee;
          padding: 0.625rem 1rem;
          font-size: 0.875rem;
          color: #14171f;
          background: white;
        }
        .input:focus {
          border-color: #3b4cca;
          outline: none;
        }
      `}</style>
    </form>
  );
}

interface FieldProps {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}

function Field({ label, required, hint, children }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">
        {label}
        {required && <span className="text-indigo"> *</span>}
      </span>
      {children}
      {hint && <span className="text-xs text-slate-light">{hint}</span>}
    </label>
  );
}
