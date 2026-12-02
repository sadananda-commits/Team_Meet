'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Captures the meeting tab so participant video can be shown inside the
 * floating window. Jitsi runs in a cross-origin iframe, so the page can't
 * touch its <video> elements directly — sharing this tab (one browser
 * prompt; pick "This Tab") is the only way to get live tiles out of it.
 * Nothing is recorded or uploaded; the stream just feeds a <video>.
 */
export function useTabPreview() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | undefined>();
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('This browser cannot capture the meeting tab.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 },
        audio: false,
        preferCurrentTab: true,
        selfBrowserSurface: 'include',
      } as DisplayMediaStreamOptions);
      s.getVideoTracks()[0]?.addEventListener('ended', stop);
      streamRef.current = s;
      setStream(s);
      setError(undefined);
    } catch {
      setError('Video preview was cancelled or blocked.');
    }
  }, [stop]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  return { stream, error, start, stop };
}
