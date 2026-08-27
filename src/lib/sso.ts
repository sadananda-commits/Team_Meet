import 'server-only';
import jwt from 'jsonwebtoken';

const SSO_SECRET = process.env.BHAKTIVEDANTA_SSO_SECRET;

export interface BhaktivedantaSsoPayload {
  email: string;
  name: string;
  role: 'student' | 'parent' | 'teacher';
  sourceId: string; // the studentId or ParentTeacher ID, for logging/debugging only
}

/**
 * Verifies a short-lived token minted by the Bhaktivedanta portal's
 * teammeet-sso endpoints (pages/api/student/teammeet-sso.js and
 * pages/api/parent/teammeet-sso.js). Both sides sign/verify with the same
 * shared secret (BHAKTIVEDANTA_SSO_SECRET), analogous to how
 * JITSI_INTERNAL_SECRET works for the Jitsi side — see src/lib/jitsi.ts.
 *
 * Throws if the token is missing, expired, or doesn't verify. Never trust
 * an unverified token's contents; this is the only thing standing between
 * "anyone with a URL" and a signed-in Team Meet session.
 */
export function verifyBhaktivedantaSsoToken(token: string): BhaktivedantaSsoPayload {
  if (!SSO_SECRET) {
    throw new Error('BHAKTIVEDANTA_SSO_SECRET is not set (see docs/SSO_BHAKTIVEDANTA.md).');
  }

  const decoded = jwt.verify(token, SSO_SECRET, {
    algorithms: ['HS256'],
    issuer: 'bhaktivedanta-portal',
    audience: 'team-meet-portal',
  }) as jwt.JwtPayload;

  if (typeof decoded.email !== 'string' || !decoded.email) {
    throw new Error('SSO token is missing an email.');
  }
  if (typeof decoded.name !== 'string' || !decoded.name) {
    throw new Error('SSO token is missing a name.');
  }
  if (decoded.role !== 'student' && decoded.role !== 'parent' && decoded.role !== 'teacher') {
    throw new Error('SSO token has an invalid role.');
  }

  return {
    email: decoded.email,
    name: decoded.name,
    role: decoded.role,
    sourceId: typeof decoded.sourceId === 'string' ? decoded.sourceId : '',
  };
}
