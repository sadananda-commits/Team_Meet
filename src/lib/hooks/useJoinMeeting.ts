'use client';

import { useCallback, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { JoinMeetingResponse } from '@/types/api';

export type JoinState =
  | { status: 'idle' }
  | { status: 'joining' }
  | { status: 'denied'; reason: NonNullable<JoinMeetingResponse['reason']>; participantCount: number; maxParticipants: number }
  | { status: 'in_call'; jitsi: NonNullable<JoinMeetingResponse['jitsi']>; participantId?: string }
  | { status: 'left' }
  | { status: 'error'; message: string };

/**
 * Wraps the hostless join/leave API. This is the only gate a participant
 * passes through before reaching the Jitsi room — there is no separate
 * "host must arrive first" step anywhere in this flow.
 */
export function useJoinMeeting(roomName: string) {
  const [state, setState] = useState<JoinState>({ status: 'idle' });
  const participantIdRef = useRef<string | undefined>(undefined);

  const join = useCallback(
    async (displayName: string) => {
      setState({ status: 'joining' });
      try {
        const { data: sessionData } = await supabaseBrowser.auth.getSession();
        const token = sessionData.session?.access_token;

        const res = await fetch(`/api/meetings/${roomName}/join`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ display_name: displayName }),
        });

        const body: JoinMeetingResponse = await res.json();

        if (!res.ok || !body.allowed || !body.jitsi) {
          setState({
            status: 'denied',
            reason: body.reason ?? 'not_authorized',
            participantCount: body.participant_count,
            maxParticipants: body.max_participants,
          });
          return;
        }

        participantIdRef.current = body.participant_id;
        setState({ status: 'in_call', jitsi: body.jitsi, participantId: body.participant_id });
      } catch (err) {
        setState({ status: 'error', message: err instanceof Error ? err.message : 'Failed to join meeting.' });
      }
    },
    [roomName]
  );

  const leave = useCallback(() => {
    const participantId = participantIdRef.current;
    const payload = JSON.stringify({ participant_id: participantId });

    // Prefer sendBeacon so the leave call survives a tab close / navigation,
    // which a normal fetch would otherwise cancel mid-flight.
    const url = `/api/meetings/${roomName}/leave`;
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
    } else {
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => {});
    }

    setState({ status: 'left' });
  }, [roomName]);

  return { state, join, leave };
}
