# Jitsi Deployment (Docker, self-hosted)

This app's video layer is a self-hosted Jitsi Meet stack running on a VPS
with Docker, separate from the Next.js app on Vercel and the database on
Supabase (see `docs/ARCHITECTURE.md`... — architecture is summarized in the
main `README.md`). This doc covers standing that stack up and wiring it to
this app.

## 1. Prerequisites

- A VPS (2 vCPU / 4GB RAM is a reasonable starting point for ~15-person
  calls with a handful of concurrent meetings; scale up if you expect many
  simultaneous meetings).
- A domain or subdomain pointed at the VPS, e.g. `meet.example.com`.
- Docker and Docker Compose installed on the VPS.
- Ports `80`, `443`, `4443/tcp`, and `10000/udp` open in your firewall/security group.

## 2. Get the official docker-compose setup

Jitsi publishes an official Docker Compose configuration. On the VPS:

```bash
git clone https://github.com/jitsi/docker-jitsi-meet.git
cd docker-jitsi-meet
cp env.example .env
```

## 3. Configure `.env`

Edit the generated `.env` file. The values that matter most for this app:

```bash
# Public hostname — must match NEXT_PUBLIC_JITSI_DOMAIN in the Next.js app
PUBLIC_URL=https://meet.example.com

# Generate strong random secrets for all of these (the repo includes a
# gen-passwords.sh script that does this for you — run it before first boot)
JICOFO_COMPONENT_SECRET=
JICOFO_AUTH_PASSWORD=
JVB_AUTH_PASSWORD=
JIGASI_XMPP_PASSWORD=
JIBRI_RECORDER_PASSWORD=
JIBRI_XMPP_PASSWORD=

# Only needed if you plan to enable recording later (see "Future Expansion"
# in the product spec) — leave disabled for the v1 release.
ENABLE_RECORDING=0

# --- JWT authentication (recommended) ---
# This is what makes the app's own authorization (visibility rules,
# participant cap) actually binding, rather than "anyone who guesses the
# room name can just open Jitsi directly." With this enabled, Jitsi will
# only accept participants carrying a valid, signed token — which this app
# mints server-side in src/lib/jitsi.ts, ONLY after it has already checked
# the meeting's visibility and current participant count.
ENABLE_AUTH=1
ENABLE_GUESTS=0
AUTH_TYPE=jwt
JWT_APP_ID=team-meet-portal
JWT_APP_SECRET=<same value as JITSI_INTERNAL_SECRET in the Next.js app's env>
JWT_ACCEPTED_ISSUERS=team-meet-portal
JWT_ACCEPTED_AUDIENCES=team-meet-portal
```

Run the password generator before first boot:

```bash
./gen-passwords.sh
```

(This fills in the `*_PASSWORD`/`*_SECRET` component values above — leave
the JWT block as you set it manually, since those three need to match what
the Next.js app signs with.)

## 4. TLS certificates

The official compose setup can provision Let's Encrypt certificates
automatically. In `.env`:

```bash
ENABLE_LETSENCRYPT=1
LETSENCRYPT_DOMAIN=meet.example.com
[email protected]
```

If you're fronting Jitsi with your own reverse proxy / load balancer
instead, set `ENABLE_LETSENCRYPT=0` and terminate TLS upstream.

## 5. Start the stack

```bash
docker compose up -d
```

Verify it's up:

```bash
docker compose ps
curl -I https://meet.example.com
```

You should be able to open `https://meet.example.com/some-test-room` in a
browser directly and join a call. If `ENABLE_GUESTS=0`, opening a room name
directly without a JWT should be rejected — that's expected and correct;
this app is the only thing that should ever be handing out a valid token.

## 6. Connect the Next.js app

In the Next.js app's environment (Vercel project settings, or `.env.local`
for development):

```bash
NEXT_PUBLIC_JITSI_DOMAIN=meet.example.com
JITSI_INTERNAL_SECRET=<same value as JWT_APP_SECRET above>
```

`NEXT_PUBLIC_JITSI_DOMAIN` is safe to expose (it's just a hostname). Never
put `JITSI_INTERNAL_SECRET` behind a `NEXT_PUBLIC_` prefix — see
`docs/ENVIRONMENT.md`.

With `JITSI_INTERNAL_SECRET` set, every call to
`POST /api/meetings/[roomName]/join` mints a fresh, short-lived JWT (3 hour
ceiling) scoped to that specific room, only after the visibility and
participant-cap checks pass. Every joiner is granted equal, non-host
permissions (`moderator: true` for all, `disableModeratorIndicator` on the
client) — consistent with the hostless requirement.

If you leave `JITSI_INTERNAL_SECRET` unset, the app falls back to joining
without a token, which only works if your Jitsi deployment has
`ENABLE_GUESTS=1`. This is fine for local development against a test Jitsi
instance, but not recommended for production, since it means anyone who
guesses or is shown a room name can join directly at the Jitsi domain,
bypassing this app's visibility rules entirely.

## 7. Capacity and scaling notes

- A single JVB (Jitsi Videobridge) instance comfortably handles a 15-person
  call; this app's hard participant cap keeps individual meetings well
  within that.
- If you expect many *concurrent* meetings rather than large individual
  ones, scale horizontally by adding more JVB instances behind the same
  Jicofo/Prosody — see the "Scaling Jitsi Meet" section of the official
  docs (https://jitsi.github.io/handbook/docs/devops-guide/devops-guide-scalable).
- Put basic uptime monitoring (e.g. an HTTP check against
  `https://meet.example.com`) in front of this stack — it's a single point
  of failure for every meeting regardless of how many the app layer has
  scheduled.

## 8. Updating

```bash
cd docker-jitsi-meet
git pull
docker compose pull
docker compose up -d
```

Review the project's release notes before updating a production instance —
config option names occasionally change between versions.
