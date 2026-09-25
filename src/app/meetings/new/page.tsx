'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { fromZonedTime } from 'date-fns-tz';
import { AuthGate } from '@/components/AuthGate';
import { supabaseBrowser } from '@/lib/supabase/client';
import { slugify } from '@/lib/room-name';
import { COMMON_TIMEZONES, guessLocalTimezone, WEEKDAY_LABELS } from '@/lib/format';
import type { MeetingType, MeetingVisibility, RecurrenceFrequency } from '@/types/database';

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

const VISIBILITY_OPTIONS: { value: MeetingVisibility; label: string; description: string }[] = [
  { value: 'anyone_with_link', label: 'Anyone with the link', description: 'No account needed — the fastest way to get a team in.' },
  { value: 'members_only', label: 'Registered members only', description: 'Anyone with an account on this portal can join.' },
  { value: 'invite_only', label: 'Invitation only', description: 'Only people you invite by email can join.' },
];

export default function NewMeetingPage() {
  return (
    <AuthGate title="Sign in to create a meeting" description="You'll get a magic link by email — no password needed.">
      <CreateMeetingForm />
    </AuthGate>
  );
}

function CreateMeetingForm() {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [timezone, setTimezone] = useState(() => guessLocalTimezone());
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [maxParticipants, setMaxParticipants] = useState(15);
  const [meetingType, setMeetingType] = useState<MeetingType>('one_time');
  const [visibility, setVisibility] = useState<MeetingVisibility>('anyone_with_link');
  const [roomNameOverride, setRoomNameOverride] = useState('');

  const [frequency, setFrequency] = useState<RecurrenceFrequency>('weekly');
  const [interval, setInterval_] = useState(1);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [endDate, setEndDate] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestedRoomName = useMemo(() => slugify(title) || 'meeting', [title]);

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

    // Combine the local date+time fields, interpreted in the selected
    // timezone, into a UTC instant to store — this is what keeps a
    // recurring meeting's wall-clock time stable regardless of the
    // viewer's own timezone.
    const localDateTime = `${date}T${time}:00`;
    const startDatetimeUtc = fromZonedTime(localDateTime, timezone);

    setIsSubmitting(true);
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const token = sessionData.session?.access_token;

      const res = await fetch('/api/meetings', {
        method: 'POST',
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
          room_name: roomNameOverride.trim() ? slugify(roomNameOverride) : undefined,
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
        throw new Error(body.error ?? 'Failed to create meeting.');
      }

      router.push(`/meetings/${body.meeting.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create meeting.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl flex-col gap-8">
      <div>
        <h1 className="font-display text-2xl font-medium text-ink">Create meeting</h1>
        <p className="mt-1 text-sm text-slate">Set it once — the link stays the same for every future occurrence.</p>
      </div>

      <Field label="Title" required>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Weekly team call"
          className="input"
          maxLength={200}
        />
      </Field>

      <Field label="Description">
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What's this meeting for?"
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

      <Field label="Room link" hint="Auto-generated from the title — edit if you'd like a different one.">
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-light">/meet/</span>
          <input
            value={roomNameOverride}
            onChange={(e) => setRoomNameOverride(e.target.value)}
            placeholder={suggestedRoomName}
            className="input font-mono text-sm"
          />
        </div>
      </Field>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-full bg-indigo px-5 py-3 text-sm font-medium text-white hover:bg-indigo-dim disabled:opacity-60"
      >
        {isSubmitting ? 'Creating…' : 'Create meeting'}
      </button>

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
