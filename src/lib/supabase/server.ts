import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * Server-side client scoped to the requester's own auth token, so Row Level
 * Security still applies. Use this for anything done "as the logged-in user".
 * Pass the caller's access token (from the request's Authorization header or
 * Supabase auth cookie) when available.
 */
export function getServerClient(accessToken?: string): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: accessToken
      ? { headers: { Authorization: `Bearer ${accessToken}` } }
      : undefined,
  });
}

/**
 * Privileged client using the service-role key, which bypasses Row Level
 * Security entirely. ONLY use this inside API routes for operations that
 * must work for anonymous "anyone with link" participants (e.g. recording a
 * join/leave for someone with no Supabase account) or for the participant
 * cap check, which must be authoritative regardless of who is asking.
 *
 * This file is marked `server-only` so importing it from a client component
 * fails the build rather than leaking the key to the browser.
 */
export function getServiceRoleClient(): SupabaseClient<Database> {
  if (!supabaseServiceRoleKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is not set. This is required for server-side privileged operations (see docs/ENVIRONMENT.md).'
    );
  }
  return createClient<Database>(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
