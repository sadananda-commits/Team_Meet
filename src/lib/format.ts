import { formatInTimeZone } from 'date-fns-tz';

export function formatOccurrenceTime(isoStart: string, timezone: string): string {
  return formatInTimeZone(new Date(isoStart), timezone, 'h:mm a');
}

export function formatOccurrenceDate(isoStart: string, timezone: string): string {
  return formatInTimeZone(new Date(isoStart), timezone, 'EEE, MMM d');
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

export function recurrenceLabel(frequency: string, interval: number): string {
  const base = { daily: 'day', weekly: 'week', monthly: 'month', custom: 'week' }[frequency] ?? 'week';
  if (interval <= 1) return `Every ${base}`;
  return `Every ${interval} ${base}s`;
}

/** Common IANA timezones for the create-meeting form's picker, plus whatever the browser reports as local. */
export const COMMON_TIMEZONES = [
  'UTC',
  'Europe/Copenhagen',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Moscow',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export function guessLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

