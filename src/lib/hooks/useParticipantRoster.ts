'use client';

import { useEffect, useRef, useState } from 'react';

export interface RosterEntry {
  id: string;
  name: string;
  isLocal: boolean;
}

/** The slice of the Jitsi IFrame API this hook relies on. */
/* eslint-disable @typescript-eslint/no-explicit-any */
interface RosterApi {
  on(event: string, listener: (payload: any) => void): unknown;
  removeListener(event: string, listener: (payload: any) => void): unknown;
  getParticipantsInfo?: () => Array<{ participantId: string; displayName?: string; formattedDisplayName?: string }>;
}

/**
 * Live roster + speaking state, built purely from the Jitsi IFrame API
 * (the call itself runs in a cross-origin iframe, so this is all the page
 * can see).
 *
 * Known API limit: Jitsi only reports mute changes for the *local*
 * participant, so remote mute state is not available here. Remote
 * participants get a speaking indicator (dominant speaker) only.
 */
export function useParticipantRoster(api: unknown, localName: string) {
  const [participants, setParticipants] = useState<RosterEntry[]>([]);
  const [speakerId, setSpeakerId] = useState<string | null>(null);
  const [localMuted, setLocalMuted] = useState(false);
  const [localVideoOff, setLocalVideoOff] = useState(false);
  const localIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!api) return;
    const a = api as RosterApi;

    const refresh = () => {
      try {
        const infos = a.getParticipantsInfo?.() ?? [];
        const list: RosterEntry[] = infos.map((p) => ({
          id: p.participantId,
          name: p.displayName || p.formattedDisplayName || 'Guest',
          isLocal: p.participantId === localIdRef.current,
        }));
        // Make sure the local participant is always listed, under their own name.
        const localId = localIdRef.current;
        if (localId && !list.some((p) => p.id === localId)) {
          list.unshift({ id: localId, name: localName, isLocal: true });
        } else {
          for (const p of list) if (p.isLocal) p.name = localName;
        }
        // Local first, then alphabetical.
        list.sort((x, y) => (x.isLocal === y.isLocal ? x.name.localeCompare(y.name) : x.isLocal ? -1 : 1));
        setParticipants(list);
      } catch {
        // API not ready yet; the next event will trigger another refresh.
      }
    };

    const handlers: Record<string, (payload: any) => void> = {
      videoConferenceJoined: (e) => {
        localIdRef.current = e?.id ?? null;
        refresh();
      },
      participantJoined: () => {
        refresh();
        setTimeout(refresh, 300);
      },
      participantLeft: () => refresh(),
      displayNameChange: () => refresh(),
      dominantSpeakerChanged: (e) => setSpeakerId(e?.id ?? null),
      audioMuteStatusChanged: (e) => setLocalMuted(Boolean(e?.muted)),
      videoMuteStatusChanged: (e) => setLocalVideoOff(Boolean(e?.muted)),
    };

    for (const [event, fn] of Object.entries(handlers)) a.on(event, fn);
    refresh();

    return () => {
      for (const [event, fn] of Object.entries(handlers)) a.removeListener(event, fn);
    };
  }, [api, localName]);

  return { participants, speakerId, localMuted, localVideoOff };
}
