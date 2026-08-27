# Single Sign-On with the Bhaktivedanta Portal

This wires the "Weekly Scheduler" menu item into both the Student and
Parent/Teacher dashboards of the Bhaktivedanta portal, so clicking it lands
signed-in users directly on this app's `/dashboard` — no separate Team Meet
login screen.

**How it works, end to end:**

```
Bhaktivedanta portal (already logged in)
        │  user clicks "Weekly Scheduler"
        ▼
Bhaktivedanta: /api/student/teammeet-sso  (or /api/parent/teammeet-sso)
   looks up the account's email, signs a short-lived (2 min) token
        │  redirects
        ▼
Team Meet: /api/sso/bhaktivedanta
   verifies the token, finds-or-creates the matching Supabase user,
   mints a one-time Supabase sign-in link
        │  redirects
        ▼
Supabase's own auth domain — verifies the link, redirects back
        │
        ▼
Team Meet /dashboard — already signed in
```

Nothing is ever emailed. The "magic link" Supabase normally sends by email
is generated directly by the server and used immediately in the redirect
chain instead.

## 1. Add the two new files to the Bhaktivedanta project

- `pages/api/student/teammeet-sso.js`
- `pages/api/parent/teammeet-sso.js`

Then install the one new dependency they need:

```bash
npm install jsonwebtoken
```

## 2. Apply the two menu-button patches

Replace `pages/portal.js` and `pages/parent-portal.js` with the patched
versions provided — each has exactly one small addition (a "Weekly
Scheduler" sidebar button), nothing else was touched. Diff them against
your existing files if you want to confirm that before replacing.

## 3. Generate a shared secret

Both sides need to sign/verify with the **same secret value**. Generate a
strong random one:

```bash
openssl rand -hex 32
```

(No OpenSSL handy? Any long random string works — a password manager's
"generate password" feature set to 40+ characters is fine too.)

## 4. Set environment variables

**On the Bhaktivedanta Vercel project**, add:

| Variable | Value |
|---|---|
| `TEAMMEET_SSO_SECRET` | the random value you generated in step 3 |
| `TEAMMEET_URL` | `https://teammeet-ashy.vercel.app` |

**On the Team Meet Vercel project**, add:

| Variable | Value |
|---|---|
| `BHAKTIVEDANTA_SSO_SECRET` | **the exact same value** as `TEAMMEET_SSO_SECRET` above |

Also add it to Team Meet's local `.env.local` if you want to test this
flow locally too (see step 6).

Redeploy both projects after adding these (or trigger a redeploy from each
Vercel dashboard).

## 5. Confirm Supabase's redirect URL allowlist

This reuses the exact same Supabase Auth setup from
`docs/GETTING_STARTED.md` Part 3 — no new configuration needed here as
long as you already added `https://teammeet-ashy.vercel.app/**` (with the
wildcard) to **Authentication → URL Configuration → Redirect URLs** in
your Supabase project. The SSO flow redirects to `/dashboard`, which that
wildcard already covers.

## 6. Test it

1. Open `https://bhaktivedanta.vercel.app/portal` and log in as a student.
2. Click **Weekly Scheduler** in the sidebar. It should open a new tab.
3. That new tab should briefly show a redirect chain, then land on
   `https://teammeet-ashy.vercel.app/dashboard` — already signed in, no
   login screen.
4. Repeat logged in as a parent or teacher at
   `https://bhaktivedanta.vercel.app/parent-portal`.

If a student's account has no `Email` value on the sheet, they'll still get
signed in — Team Meet just uses a stable placeholder identifier internally
for them (see the comment in `pages/api/student/teammeet-sso.js`).

### Troubleshooting

| Symptom | Likely cause |
|---|---|
| "Weekly Scheduler is not configured yet" | `TEAMMEET_SSO_SECRET` isn't set on the Bhaktivedanta Vercel project, or the deploy hasn't picked it up yet — redeploy after adding it. |
| "Your sign-in link is invalid" on the Team Meet side | The two secrets don't match exactly — re-copy the value into both projects, watching for accidental whitespace. |
| "Your sign-in link has expired" | The token is only valid for 2 minutes — this fires if someone bookmarks/reuses an old link rather than clicking the button fresh. Just click **Weekly Scheduler** again. |
| Redirect lands on Supabase's site with an error page | Double-check the Redirect URL allowlist in step 5. |
| New tab opens but shows a blank Team Meet page | Confirm `NEXT_PUBLIC_APP_URL` on the Team Meet project is set to `https://teammeet-ashy.vercel.app` (no trailing slash) — this is what `redirectTo` is built from. |

## A security note worth reading

`teammeet-sso.js` on the Bhaktivedanta side trusts whatever `studentId` (or
parent/teacher `id`) is passed to it — it doesn't re-check a password at
that point. This matches the trust model your existing
`pages/api/student/profile.js` already uses for its non-password
`updateAccount` fields (name, email, phone, address all update on nothing
but a trusted `studentId`), so it's not a new category of risk, just the
same one extended to a new endpoint.

In practice this means: anyone who can guess or obtain a valid `studentId`
could get signed into Team Meet as that student, without their password.
Since these IDs look like `APX262834` (effectively random), this is a low
but non-zero risk — mainly worth knowing about rather than something that
needs fixing today.

If you want to close this later, the cleanest fix is to make the
Bhaktivedanta backend issue its own short-lived signed session token at
*login* time (store it in `localStorage` alongside `vedanta_profile`), and
have `teammeet-sso.js` require and verify that token instead of trusting a
bare `studentId`/`id` query param. That's a real change to the portal's
auth architecture, though — worth a dedicated task of its own rather than
folding into this one.
