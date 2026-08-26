'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { MeetingWithRecurrence } from '@/types/database';

export type MeetingsFilter = 'all' | 'upcoming' | 'past' | 'recurring' | 'one_time';

interface UseMeetingsResult {
  meetings: MeetingWithRecurrence[];
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Fetches meetings visible to the current caller (authenticated or not —
 * "anyone with link" meetings are readable by anyone). Server-side filters
 * (past/upcoming/recurring/one_time) are passed through; day-level filters
 * like "today"/"this week" are applied client-side against the expanded
 * occurrence list, since recurring meetings need RRULE expansion first
 * (see src/lib/recurrence.ts).
 */
export function useMeetings(filter: MeetingsFilter = 'all'): UseMeetingsResult {
  const [meetings, setMeetings] = useState<MeetingWithRecurrence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refetchToken, setRefetchToken] = useState(0);

  const refetch = useCallback(() => setRefetchToken((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const { data: sessionData } = await supabaseBrowser.auth.getSession();
        const token = sessionData.session?.access_token;

        const params = filter !== 'all' ? `?filter=${filter}` : '';
        const res = await fetch(`/api/meetings${params}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `Failed to load meetings (${res.status})`);
        }

        const body = await res.json();
        if (!cancelled) {
          setMeetings(body.meetings ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load meetings.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [filter, refetchToken]);

  return { meetings, isLoading, error, refetch };
}
