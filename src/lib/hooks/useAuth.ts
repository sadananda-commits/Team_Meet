'use client';

import { useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabaseBrowser } from '@/lib/supabase/client';

export interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
}

/**
 * Tracks the current Supabase auth session client-side. Meetings with
 * visibility "anyone_with_link" work fine with session === null — this hook
 * only matters for gating create/edit actions and members_only/invite_only
 * joins, never for the hostless-join flow itself (see /meet/[roomName]).
 */
export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setIsLoading(false);
      }
    });

    const { data: listener } = supabaseBrowser.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return { session, user: session?.user ?? null, isLoading };
}
