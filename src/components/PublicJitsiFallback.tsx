'use client';

import { useState } from 'react';
import { buildPublicJitsiUrl } from '@/lib/jitsi-client';

interface PublicJitsiFallbackProps {
  domain: string;
  roomName: string;
  displayName: string;
  onLeave: () => void;
}

/**
 * Used only when the app is pointed at Jitsi's public demo server
 * (meet.jit.si), which restricts embedded/IFrame-API sessions to a few
 * minutes. Opening the same room as a normal page load in a new tab has no
 * such restriction, so that's what this does — at the cost of the call
 * happening outside this app's UI. Once you self-host Jitsi, the app
 * automatically goes back to the full embedded experience (see JitsiRoom).
 */
export function PublicJitsiFallback({ domain, roomName, displayName, onLeave }: PublicJitsiFallbackProps) {
  const [opened, setOpened] = useState(false);
  const url = buildPublicJitsiUrl(domain, roomName, displayName);

  function handleOpen() {
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpened(true);
  }

  function handleLeave() {
    onLeave();
  }

  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-5 bg-ink px-6 text-center">
      <h1 className="font-display text-xl font-medium text-white">
        {opened ? "You're in the meeting" : 'Ready to join'}
      </h1>
      <p className="max-w-sm text-sm text-slate-light">
        This meeting is running on Jitsi's free public server, which opens in its own tab rather than inside this
        app. Your name is already filled in — just click Join in the new tab.
      </p>

      <button
        onClick={handleOpen}
        className="rounded-full bg-indigo px-6 py-3 text-sm font-medium text-white hover:bg-indigo-dim"
      >
        {opened ? 'Reopen meeting tab' : 'Open meeting in new tab'}
      </button>

      {opened && (
        <div className="mt-6 flex flex-col items-center gap-2 border-t border-white/10 pt-6">
          <p className="max-w-sm text-xs text-slate-light">
            When you're done, come back here and click below — this frees up your spot for the meeting's
            participant limit.
          </p>
          <button
            onClick={handleLeave}
            className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-medium text-white hover:border-white/40"
          >
            I've left the meeting
          </button>
        </div>
      )}
    </div>
  );
}
