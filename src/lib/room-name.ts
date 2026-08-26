import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

/**
 * Slugify a meeting title into a URL-safe, human-readable base, e.g.
 * "Weekly Team Call!" -> "weekly-team-call"
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
    .replace(/-$/, '');
}

const FALLBACK_SLUG = 'meeting';
const SUFFIX_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // no ambiguous chars

function randomSuffix(length = 4): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SUFFIX_ALPHABET[Math.floor(Math.random() * SUFFIX_ALPHABET.length)];
  }
  return out;
}

/**
 * Generates a unique, human-readable room name for a meeting.
 *
 * For recurring meetings this room name is stored once on the `meetings`
 * row and reused for every future occurrence, which is what keeps the
 * meeting URL stable (FR-09) — the calendar renders each occurrence but
 * they all resolve to the same /meet/[roomName] link.
 *
 * Tries the bare slug first (e.g. "weekly-team-call"); if that's taken,
 * appends a short random suffix and retries a bounded number of times.
 */
export async function generateUniqueRoomName(
  supabase: SupabaseClient<Database>,
  title: string,
  maxAttempts = 8
): Promise<string> {
  const base = slugify(title) || FALLBACK_SLUG;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${randomSuffix()}`;

    const { data, error } = await supabase
      .from('meetings')
      .select('id')
      .eq('room_name', candidate)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to check room name uniqueness: ${error.message}`);
    }
    if (!data) {
      return candidate;
    }
  }

  // Extremely unlikely: fall back to a long random slug to guarantee progress.
  return `${base}-${randomSuffix(8)}`;
}
