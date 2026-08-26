import 'server-only';
import type { NextRequest } from 'next/server';
import { getServerClient } from './supabase/server';

export interface RequestActor {
  userId: string | null;
  email: string | null;
  accessToken: string | null;
  isAuthenticated: boolean;
}

/**
 * Resolves who is making the request, if anyone. Meetings with visibility
 * "anyone_with_link" must keep working for a fully anonymous caller
 * (isAuthenticated === false, userId === null) — that's what makes hostless
 * join-by-link possible for people without an account.
 */
export async function getRequestActor(request: NextRequest): Promise<RequestActor> {
  const authHeader = request.headers.get('authorization');
  const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : null;

  if (!accessToken) {
    return { userId: null, email: null, accessToken: null, isAuthenticated: false };
  }

  const supabase = getServerClient(accessToken);
  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data.user) {
    return { userId: null, email: null, accessToken: null, isAuthenticated: false };
  }

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    accessToken,
    isAuthenticated: true,
  };
}

/**
 * Generates a stable-enough anonymous identity for participants joining an
 * "anyone with link" meeting without an account, so they still show up
 * distinctly in the participant roster and Jitsi.
 */
export function generateAnonymousId(): string {
  return `anon-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}
