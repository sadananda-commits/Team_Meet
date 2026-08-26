'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/hooks/useAuth';
import { supabaseBrowser } from '@/lib/supabase/client';

interface AuthGateProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

/**
 * Gates its children behind an authenticated Supabase session, using
 * passwordless magic-link sign-in. This only guards authenticated actions
 * like creating a meeting — it is never used on the /meet/[roomName] join
 * flow itself, which must keep working for anonymous "anyone with link"
 * participants.
 */
export function AuthGate({ children, title = 'Sign in to continue', description }: AuthGateProps) {
  const { user, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isLoading) {
    return <p className="text-sm text-slate">Checking your session…</p>;
  }

  if (user) {
    return <>{children}</>;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setErrorMessage(null);
    const { error } = await supabaseBrowser.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.href : undefined },
    });
    if (error) {
      setStatus('error');
      setErrorMessage(error.message);
    } else {
      setStatus('sent');
    }
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-3 rounded-card border border-line bg-white p-6 text-center">
      <h2 className="font-display text-lg font-medium text-ink">{title}</h2>
      {description && <p className="text-sm text-slate">{description}</p>}

      {status === 'sent' ? (
        <p className="text-sm text-live">Check {email} for a sign-in link.</p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="rounded-full border border-line px-4 py-2.5 text-sm text-ink placeholder:text-slate-light focus:border-indigo"
          />
          <button
            type="submit"
            disabled={status === 'sending'}
            className="rounded-full bg-indigo px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-dim disabled:opacity-60"
          >
            {status === 'sending' ? 'Sending link…' : 'Send sign-in link'}
          </button>
          {status === 'error' && errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}
        </form>
      )}
    </div>
  );
}
