# Team Meet — Team Calling and Meeting Portal

A lightweight, hostless meeting portal for small teams (up to 15 people per
call). Create a one-time or recurring meeting, share one link, and whoever
gets there first can start the call — no host has to be present or click
"start" first.

## How it works

The app deliberately separates two layers:

- **Application layer** (this repo): users, meetings, recurrence,
  scheduling, invitations, visibility rules, and the participant cap. Built
  with Next.js (App Router), TypeScript, Tailwind, and Supabase/PostgreSQL.
- **Media layer**: Jitsi Meet, self-hosted via Docker, handles the actual
  audio/video/screen-share WebRTC connections. This app never touches media
  streams directly — it only decides *whether* someone is allowed to join a
  given room, and (optionally) mints a short-lived signed token for the
  ones who are.

That separation is what makes the "hostless" requirement work: joining a
meeting is just `POST /api/meetings/[roomName]/join` checking visibility +
the current participant count, then handing back Jitsi connection details.
There is no server-side notion of a host who has to be online first.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 14 (App Router), React, TypeScript, Tailwind CSS |
| Backend | Next.js API routes |
| Database | Supabase (PostgreSQL), Row Level Security |
| Auth | Supabase Auth, passwordless email magic link |
| Video | Jitsi Meet, self-hosted via Docker (`@jitsi/react-sdk` on the frontend) |
| Recurrence | `rrule` |
| Validation | `zod` |
| Deployment | Vercel (app) + a Docker VPS (Jitsi) + Supabase (DB) |

## Project structure

```
src/
  app/
    dashboard/          Home dashboard — happening now / upcoming / recent
    meetings/            Meetings list (filters) + [id] detail page
    meetings/new/         Create meeting form
    calendar/            Month/week calendar
    meet/[roomName]/       The actual meeting room (name-gate → Jitsi embed)
    api/meetings/          REST API — create/list/update/delete/join/leave
  components/            Shared UI (MeetingCard, NavBar, AuthGate, JitsiRoom, …)
  lib/
    supabase/             Browser + server Supabase clients
    hooks/                useAuth, useMeetings, useMeeting, useJoinMeeting
    recurrence.ts         rrule-based occurrence expansion
    room-name.ts           Human-readable, collision-checked room name generation
    jitsi.ts               Server-side Jitsi JWT signing
    validation.ts          zod schemas for the meeting API
  types/                 Shared TypeScript types (mirrors the DB schema)
supabase/
  migrations/0001_init.sql  Full schema, indexes, triggers, RLS policies
docs/
  ENVIRONMENT.md           Every env var, and which ones are safe to expose
  SUPABASE_SETUP.md         Supabase project + migration + auth setup
  JITSI_DEPLOYMENT.md        Self-hosted Jitsi via Docker, JWT wiring
```

## Local development

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Supabase

Follow `docs/SUPABASE_SETUP.md` to create a project, run the migration, and
enable email auth.

### 3. Set up Jitsi (or use a public instance for quick local testing)

For real local development, either:

- Point `NEXT_PUBLIC_JITSI_DOMAIN` at a self-hosted instance you already
  have running (see `docs/JITSI_DEPLOYMENT.md`), or
- For a quick smoke test only, point it at a public Jitsi instance (e.g.
  `meet.jit.si`) and leave `JITSI_INTERNAL_SECRET` unset. **Do not use a
  public instance in production** — it has no relationship to this app's
  visibility rules or participant cap.

### 4. Configure environment variables

Create `.env.local` at the project root with the variables documented in
`docs/ENVIRONMENT.md`.

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — it redirects to
`/dashboard`.

### 6. Type-check and build

```bash
npm run type-check
npm run build
```

## Deploying

1. **Database**: Supabase project, per `docs/SUPABASE_SETUP.md`.
2. **Video**: a Docker VPS running self-hosted Jitsi, per
   `docs/JITSI_DEPLOYMENT.md`. Enable JWT auth there so the app's
   visibility/capacity checks are actually enforced.
3. **App**: push this repo to Vercel, add the environment variables from
   `docs/ENVIRONMENT.md` in Project Settings → Environment Variables
   (marking the service-role key and Jitsi secret as sensitive), and
   deploy. No special build configuration is needed beyond the standard
   Next.js preset.

## v1 scope

Per the technical spec, the first release intentionally excludes recording,
transcripts, AI summaries, and analytics — the priority is reliability and
simplicity for the core loop: create a meeting, share the link, join
without a host, talk, share your screen, leave. Everything under "Future
Expansion" in the product spec (recording, calendar integrations, waiting
rooms, persistent chat, etc.) was designed around without being built, so
none of it requires reworking the data model — e.g. `meeting_participants`
already has `joined_at`/`left_at`/`total_duration` ready for attendance
reports, and the app/media-layer split leaves room for a recording pipeline
to hang off the Jitsi side later without touching the scheduling logic.
