# Supabase Setup

## 1. Create a project

Create a new project at [supabase.com](https://supabase.com). Note the
project URL and the `anon` / `service_role` keys from Project Settings → API
— you'll need them for `docs/ENVIRONMENT.md`.

## 2. Run the migration

Using the Supabase CLI (recommended):

```bash
npm install -g supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

This applies `supabase/migrations/0001_init.sql`, which creates:

- `users`, `meetings`, `meeting_recurrence`, `meeting_participants`, `meeting_invitations`
- Indexes on the columns the app queries most (start time, room name, meeting ownership)
- A trigger that auto-creates a `public.users` profile row whenever someone
  signs up through Supabase Auth
- Row Level Security policies on every table (see the migration file for the
  exact rules — in short: `anyone_with_link` meetings are publicly
  readable, `members_only` requires any authenticated account,
  `invite_only` requires a matching invitation row or meeting ownership,
  and only a meeting's creator can update or cancel it)

Alternatively, paste the contents of the migration file directly into the
Supabase SQL Editor and run it.

## 3. Enable email auth (magic link)

This app uses passwordless email sign-in. In the Supabase dashboard:

- Authentication → Providers → Email → make sure it's enabled
- Authentication → URL Configuration → set **Site URL** to your deployed
  app URL (and add `http://localhost:3000` under **Redirect URLs** for
  local development)

No password provider setup is needed — `AuthGate` in the app only calls
`signInWithOtp`.

## 4. Add the environment variables

Copy the project URL and keys into the Next.js app's environment as
described in `docs/ENVIRONMENT.md`.

## 5. Verify Row Level Security

Row Level Security is enabled on every table in the migration. If you add
new tables or columns later, remember: the app's browser client
(`src/lib/supabase/client.ts`) and most of the server client
(`getServerClient` in `src/lib/supabase/server.ts`) rely entirely on RLS to
keep users from reading or writing data they shouldn't. Only
`getServiceRoleClient()` bypasses it, and that's intentionally limited to
the two places that must work for anonymous participants: the join and
leave routes.
