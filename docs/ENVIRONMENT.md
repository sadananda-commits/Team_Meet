# Environment Variables

Create a `.env.local` file at the project root (never commit this file).

```bash
# Public app URL, used to build shareable meeting links
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Supabase — from Project Settings > API
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# SERVER ONLY. Never prefix with NEXT_PUBLIC_. Used only inside API routes
# (src/app/api/**) for privileged operations like enforcing the participant
# cap and writing attendance records for anonymous "anyone with link" joins.
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Jitsi
# Public domain of your self-hosted (or hosted) Jitsi deployment.
NEXT_PUBLIC_JITSI_DOMAIN=meet.example.com

# SERVER ONLY. Shared secret used to sign short-lived Jitsi JWTs so that
# meeting access control (visibility, participant cap) is enforced by the
# app before a user is handed a token — never trust the client alone.
# Leave unset if your Jitsi deployment does not require JWT auth.
JITSI_INTERNAL_SECRET=change-me

# SERVER ONLY. Shared secret for the Bhaktivedanta portal single sign-on
# bridge (see docs/SSO_BHAKTIVEDANTA.md) — must exactly match
# TEAMMEET_SSO_SECRET set on the Bhaktivedanta portal's Vercel project.
# Leave unset if you aren't using that integration.
BHAKTIVEDANTA_SSO_SECRET=change-me
```

## Notes on secret handling

- Anything prefixed `NEXT_PUBLIC_` is bundled into client-side JavaScript and
  is **not** a secret. Only put values there that are safe to expose (public
  URLs, the Supabase anon key, which is designed to be public and is
  constrained by Row Level Security).
- `SUPABASE_SERVICE_ROLE_KEY` and `JITSI_INTERNAL_SECRET` must only ever be
  read inside server-side code (API routes, server actions). Never import
  them into a client component.
- On Vercel, set these under Project Settings → Environment Variables, and
  mark the service-role key and Jitsi secret as "Sensitive" so they are
  write-only in the dashboard.
