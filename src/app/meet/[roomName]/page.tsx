'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useAuth } from '@/lib/hooks/useAuth';
import { useJoinMeeting } from '@/lib/hooks/useJoinMeeting';
import { isPublicJitsiDemoServer } from '@/lib/jitsi-client';
import { PublicJitsiFallback } from '@/components/PublicJitsiFallback';

const JitsiRoom = dynamic(() => import('@/components/JitsiRoom').then((mod) => mod.JitsiRoom), {
  ssr: false,
  loading: () => <FullScreenMessage title="Loading meeting room…" />,
});

const DENIAL_MESSAGES: Record<string, string> = {
  meeting_full: 'This meeting has reached its maximum participant limit.',
  not_authorized: "You're not authorized to join this meeting. Ask the organizer to invite you.",
  meeting_not_found: "This meeting link doesn't exist or has been cancelled.",
};

export default function MeetingRoomPage({ params }: { params: { roomName: string } }) {
  const { user, isLoading: authLoading } = useAuth();
  const { state, join, leave } = useJoinMeeting(params.roomName);
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    if (!authLoading && user) {
      const metaName = (user.user_metadata?.name as string | undefined) ?? user.email?.split('@')[0];
      if (metaName) setDisplayName((prev) => prev || metaName);
    }
  }, [authLoading, user]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    join(displayName.trim());
  }

  function handleLeave() {
    leave();
  }

  if (state.status === 'in_call') {
    // meet.jit.si (Jitsi's public demo server) restricts *embedded*
    // sessions to a few minutes — see src/lib/jitsi-client.ts. A
    // self-hosted domain (docs/JITSI_DEPLOYMENT.md) has no such limit and
    // uses the full in-app embed below.
    if (isPublicJitsiDemoServer(state.jitsi.domain)) {
      return (
        <PublicJitsiFallback
          domain={state.jitsi.domain}
          roomName={state.jitsi.room_name}
          displayName={state.jitsi.display_name}
          onLeave={handleLeave}
        />
      );
    }
    return (
      <JitsiRoom
        domain={state.jitsi.domain}
        roomName={state.jitsi.room_name}
        jwt={state.jitsi.jwt}
        displayName={state.jitsi.display_name}
        onLeave={handleLeave}
      />
    );
  }

  if (state.status === 'left') {
    return (
      <FullScreenMessage title="You left the meeting">
        <div className="flex gap-3">
          <button onClick={() => join(displayName)} className="rounded-full bg-indigo px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-dim">
            Rejoin
          </button>
          <Link href="/dashboard" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink hover:border-indigo">
            Back to dashboard
          </Link>
        </div>
      </FullScreenMessage>
    );
  }

  if (state.status === 'denied') {
    return (
      <FullScreenMessage title="Can't join this meeting" description={DENIAL_MESSAGES[state.reason]}>
        {state.reason === 'meeting_full' && (
          <p className="text-sm text-slate-light">
            {state.participantCount} / {state.maxParticipants} participants currently in the call.
          </p>
        )}
        {state.reason === 'not_authorized' && !user && (
          <p className="text-sm text-slate-light">
            <Link href="/meetings/new" className="text-indigo hover:text-indigo-dim">
              Sign in
            </Link>{' '}
            if you have an account with access.
          </p>
        )}
        <Link href="/dashboard" className="mt-2 rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink hover:border-indigo">
          Back to dashboard
        </Link>
      </FullScreenMessage>
    );
  }

  if (state.status === 'error') {
    return (
      <FullScreenMessage title="Something went wrong" description={state.message}>
        <Link href="/dashboard" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink hover:border-indigo">
          Back to dashboard
        </Link>
      </FullScreenMessage>
    );
  }

  // idle | joining — the name-gate. This is the only checkpoint before the
  // call: no host has to be present, no host has to approve — authorization
  // is resolved entirely by /api/meetings/[roomName]/join.
  return (
    <FullScreenMessage title="Join meeting">
      <form onSubmit={handleSubmit} className="flex w-full max-w-xs flex-col gap-3">
        <input
          autoFocus
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Your name"
          maxLength={100}
          className="rounded-full border border-line px-4 py-2.5 text-center text-sm text-white placeholder:text-slate-light focus:border-indigo"
          style={{ background: 'rgba(255,255,255,0.08)' }}
        />
        <button
          type="submit"
          disabled={state.status === 'joining' || !displayName.trim()}
          className="rounded-full bg-indigo px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-dim disabled:opacity-60"
        >
          {state.status === 'joining' ? 'Joining…' : 'Join now'}
        </button>
      </form>
    </FullScreenMessage>
  );
}

function FullScreenMessage({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-4 bg-ink px-6 text-center">
      <h1 className="font-display text-xl font-medium text-white">{title}</h1>
      {description && <p className="max-w-sm text-sm text-slate-light">{description}</p>}
      {children}
    </div>
  );
}
