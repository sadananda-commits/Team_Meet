'use client';

import { useCallback, useRef, useState } from 'react';

export type LocalRecordingStatus = 'idle' | 'requesting' | 'recording' | 'saving' | 'error';

export interface LocalRecordingState {
  status: LocalRecordingStatus;
  error?: string;
}

/**
 * Client-side, composite meeting recording — no Jibri / server-side
 * recording infra required.
 *
 * How it works: the participant who starts recording is prompted (via the
 * browser's native getDisplayMedia picker) to share their own meeting tab.
 * That capture already contains everyone's video tiles exactly as rendered
 * plus the mixed audio Jitsi is playing back for every other participant.
 * We additionally pull in the local participant's own microphone track
 * (tab-audio capture doesn't reliably include the local mic in every
 * browser) and mix the two audio sources together with the Web Audio API
 * before handing the combined stream to MediaRecorder. When recording
 * stops, the encoded file is downloaded straight to that participant's
 * machine — nothing is ever uploaded anywhere.
 *
 * This is inherently tied to whichever device starts the recording: since
 * this app is hostless (see src/lib/jitsi.ts), any participant can start
 * one, and it saves locally to *their* device, not a shared "host" machine.
 *
 * Limitations (surface these to users if needed):
 *  - Requires a Chromium or Firefox desktop browser; getDisplayMedia tab/
 *    audio capture is unsupported or unreliable on Safari and on mobile.
 *  - Requires a user gesture and the browser's own screen-share consent
 *    prompt — this can't be started silently or automatically.
 *  - Only captures what's on screen for the recording participant (e.g.
 *    tile layout, active speaker view) at the moment they were recording.
 */
export function useLocalRecording(roomName: string) {
  const [state, setState] = useState<LocalRecordingState>({ status: 'idle' });

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const cleanupTracks = useCallback(() => {
    displayStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close().catch(() => {});
    displayStreamRef.current = null;
    micStreamRef.current = null;
    audioContextRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      setState({ status: 'saving' });
      recorder.stop(); // onstop handler (set up in start()) does the download + cleanup
    } else {
      cleanupTracks();
      setState({ status: 'idle' });
    }
  }, [cleanupTracks]);

  const start = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setState({ status: 'error', error: 'This browser does not support recording. Try Chrome, Edge, or Firefox on desktop.' });
      return;
    }

    setState({ status: 'requesting' });

    try {
      // The picker's "This Tab" option is what the user should choose — that's
      // what makes this a full composite recording of the meeting rather than
      // an arbitrary screen/window capture.
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      displayStreamRef.current = displayStream;

      // Best-effort: some browsers/OS combos don't grant tab audio, or the
      // user picked a source with no audio track. Recording still proceeds
      // with video-only + mic in that case.
      let micStream: MediaStream | null = null;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = micStream;
      } catch {
        // Mic permission denied or unavailable — continue without it.
      }

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const destination = audioContext.createMediaStreamDestination();

      const displayAudioTracks = displayStream.getAudioTracks();
      if (displayAudioTracks.length > 0) {
        audioContext.createMediaStreamSource(new MediaStream(displayAudioTracks)).connect(destination);
      }
      if (micStream) {
        audioContext.createMediaStreamSource(micStream).connect(destination);
      }

      const combined = new MediaStream([
        ...displayStream.getVideoTracks(),
        ...destination.stream.getAudioTracks(),
      ]);

      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        .find((type) => MediaRecorder.isTypeSupported(type)) ?? '';

      const recorder = new MediaRecorder(combined, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        chunksRef.current = [];

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `${roomName || 'meeting'}-recording-${timestamp}.webm`;

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        // Give the browser a moment to start the download before revoking.
        setTimeout(() => URL.revokeObjectURL(url), 2000);

        cleanupTracks();
        setState({ status: 'idle' });
      };

      // If the user stops sharing from the browser's own "Stop sharing" UI
      // (rather than our button), treat that as the stop signal too.
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => stop());

      recorderRef.current = recorder;
      recorder.start(1000); // 1s timeslice so we always have flushable chunks
      setState({ status: 'recording' });
    } catch (err) {
      cleanupTracks();
      const message =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Screen-share permission was denied, so recording could not start.'
          : 'Could not start recording.';
      setState({ status: 'error', error: message });
    }
  }, [roomName, cleanupTracks, stop]);

  return { state, start, stop };
}
