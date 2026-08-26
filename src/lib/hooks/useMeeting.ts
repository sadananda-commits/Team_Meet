'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { MeetingWithRecurrence } from '@/types/database';

interface UseMeetingResult {
  meeting: MeetingWithRecurrence | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useMeeting(id: string): UseMeetingResult {
  const [meeting, setMeeting] = useState<MeetingWithRecurrence | null>(null);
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

        const res = await fetch(`/api/meetings/${id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `Failed to load meeting (${res.status})`);
        }

        const body = await res.json();
        if (!cancelled) setMeeting(body.meeting ?? null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load meeting.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    if (id) load();
    return () => {
      cancelled = true;
    };
  }, [id, refetchToken]);

  return { meeting, isLoading, error, refetch };
}
