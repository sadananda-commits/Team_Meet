import 'server-only';
import jwt from 'jsonwebtoken';

const JITSI_DOMAIN = process.env.NEXT_PUBLIC_JITSI_DOMAIN;
const JITSI_INTERNAL_SECRET = process.env.JITSI_INTERNAL_SECRET;

export function getJitsiDomain(): string {
  if (!JITSI_DOMAIN) {
    throw new Error('NEXT_PUBLIC_JITSI_DOMAIN is not set (see docs/ENVIRONMENT.md).');
  }
  return JITSI_DOMAIN;
}

export interface JitsiTokenParams {
  roomName: string;
  userId: string; // Supabase user id, or a generated anonymous id
  displayName: string;
  avatarUrl?: string;
  /** Every participant is allowed to moderate their own screen share; this
   * app has no host concept, so all joiners get equal, non-host permissions. */
  isModerator?: boolean;
}

/**
 * Signs a short-lived JWT for a Jitsi self-hosted deployment configured with
 * JWT auth (see docs/JITSI_DEPLOYMENT.md). This is what makes access control
 * (visibility rules, participant cap) actually enforced server-side instead
 * of trusted to the client: the app only ever mints a token after it has
 * already checked those rules in the join API route.
 *
 * If JITSI_INTERNAL_SECRET is not configured, returns null and the app falls
 * back to joining Jitsi without a token (fine for local dev / lobby-based
 * self-hosted setups that don't require JWT auth).
 */
export function signJitsiToken(params: JitsiTokenParams): string | null {
  if (!JITSI_INTERNAL_SECRET) {
    return null;
  }

  const domain = getJitsiDomain();
  const now = Math.floor(Date.now() / 1000);

  const payload = {
    aud: 'team-meet-portal',
    iss: 'team-meet-portal',
    sub: domain,
    room: params.roomName,
    iat: now,
    nbf: now - 10,
    exp: now + 60 * 60 * 3, // 3 hour ceiling; a fresh token is minted per join
    context: {
      user: {
        id: params.userId,
        name: params.displayName,
        avatar: params.avatarUrl,
        // No participant is flagged as a "host" — hostless by design.
        moderator: params.isModerator ?? true,
      },
    },
  };

  return jwt.sign(payload, JITSI_INTERNAL_SECRET, { algorithm: 'HS256' });
}
