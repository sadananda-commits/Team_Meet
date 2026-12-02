'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface DocumentPipApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

function getDocumentPipApi(): DocumentPipApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { documentPictureInPicture?: DocumentPipApi }).documentPictureInPicture;
}

export function isDocumentPipSupported(): boolean {
  return Boolean(getDocumentPipApi());
}

/**
 * Wraps the Document Picture-in-Picture API (Chromium 116+ only): an
 * always-on-top window that can hold arbitrary HTML and stays visible over
 * other tabs and apps.
 *
 * Browsers only allow `requestWindow()` from a real user gesture, so
 * `open()` resolves to false (rather than throwing) when it is blocked —
 * callers should fall back to an in-page overlay and offer a button.
 */
export function useDocumentPip(onClosed?: () => void) {
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const pipRef = useRef<Window | null>(null);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;

  const open = useCallback(async (size = { width: 340, height: 440 }): Promise<boolean> => {
    const api = getDocumentPipApi();
    if (!api) return false;
    if (pipRef.current) return true;
    try {
      const win = await api.requestWindow(size);
      pipRef.current = win;
      win.document.title = 'Meeting';
      win.document.documentElement.style.colorScheme = 'dark';
      win.document.body.style.margin = '0';
      win.document.body.style.background = '#1c2025';
      win.addEventListener('pagehide', () => {
        pipRef.current = null;
        setPipWindow(null);
        onClosedRef.current?.();
      });
      setPipWindow(win);
      return true;
    } catch {
      return false; // blocked (no user gesture) or otherwise unavailable
    }
  }, []);

  const close = useCallback(() => {
    pipRef.current?.close();
  }, []);

  useEffect(() => () => pipRef.current?.close(), []);

  return { pipWindow, open, close };
}
