# Getting Started: From Zero to Deployed

This guide assumes you've never done this before. Every step includes the
exact command to type and what you should see afterward. Work through it
in order — don't skip ahead.

**Roughly what we're doing, in order:**
1. Install the tools you need on your computer
2. Get the project files onto your computer and install its dependencies
3. Create a free Supabase account (this is your database)
4. Get a test video server working (so you can try meetings locally)
5. Run the app on your own computer and actually test it
6. Put the code on GitHub
7. Deploy it to Vercel so it's live on the internet
8. (Later, when you're ready for real use) set up your own private video server

Budget **1–2 hours** for your first time through this, including waiting
for accounts to be created and things to install. It's normal for this to
take a while the first time — every step after this will be much faster.

---

## Part 1 — Install the tools you need

You need three things on your computer: **Node.js**, **npm** (comes with
Node.js), and **Git**. If you're not sure whether you already have them,
open a terminal and check.

### Opening a terminal

- **Mac**: Press `Cmd + Space`, type "Terminal", press Enter.
- **Windows**: Press the Start key, type "PowerShell", press Enter.
- **Linux**: You know how to do this already.

### Check if you already have Node.js

Type this and press Enter:

```bash
node -v
```

- If you see something like `v20.11.0` or any version **v18 or higher**,
  you're good — skip to "Check if you have Git" below.
- If you see "command not found" or similar, you need to install it.

### Install Node.js (if needed)

Go to **https://nodejs.org** in your browser. Download the **LTS** version
(the button that says "LTS", not "Current"). Run the installer you
downloaded, clicking through with the default options.

Once it's done, close your terminal, open a new one, and check again:

```bash
node -v
npm -v
```

You should now see version numbers for both.

### Check if you have Git

```bash
git -v
```

- If you see a version number, you're set.
- If not, go to **https://git-scm.com/downloads**, download the installer
  for your operating system, and run it with default options. Then close
  and reopen your terminal and check again.

### Get a code editor (if you don't have one)

Download **VS Code** for free at **https://code.visualstudio.com** — it's
the standard tool for this kind of work and makes editing files much
easier than plain text editors. Install it with default options.

**✅ Checkpoint:** `node -v`, `npm -v`, and `git -v` all print version
numbers with no errors.

---

## Part 2 — Get the project onto your computer

### Unzip the project

Take the `team-meet-portal.zip` file I gave you and unzip it somewhere you
can find easily — for example, your Desktop or a folder called `Projects`
in your home directory.

After unzipping, you should have a folder called `team-meet` containing
folders like `src`, `supabase`, `docs`, and a file called `package.json`.

### Open it in VS Code

Open VS Code, then go to **File → Open Folder…** and select the
`team-meet` folder you just unzipped. You should see the project's files
in the sidebar on the left.

### Open a terminal inside VS Code

In VS Code, go to **Terminal → New Terminal** (or press `` Ctrl+` `` /
`` Cmd+` ``). A terminal panel opens at the bottom, already pointed at your
project folder — you'll do everything from here for the rest of this
guide.

### Install the project's dependencies

In that terminal, type:

```bash
npm install
```

This downloads all the code libraries the project depends on (Next.js,
React, Supabase's client library, etc.) into a folder called
`node_modules`. It can take a minute or two and will print a lot of text —
that's normal. When it's done, you'll see your prompt again with no red
error text (some yellow "warnings" are fine and normal).

**✅ Checkpoint:** A `node_modules` folder now exists inside `team-meet`,
and the terminal shows no errors.

---

## Part 3 — Set up your database (Supabase)

Supabase is a free service that gives you a PostgreSQL database plus
built-in user sign-in, without you having to run any database software
yourself.

### Create your account and project

1. Go to **https://supabase.com** and click **Start your project**.
2. Sign up (GitHub sign-in is fastest if you have a GitHub account —
   we'll be using GitHub anyway later).
3. Click **New Project**.
4. Fill in:
   - **Name**: `team-meet` (or anything you like)
   - **Database Password**: click "Generate a password" and **save it
     somewhere** (a notes app, password manager) — you likely won't need
     it directly for this app, but it's good practice to keep it.
   - **Region**: pick whichever is closest to you or your team.
5. Click **Create new project**. This takes 1–2 minutes to provision — go
   grab a coffee.

### Get your project's API keys

Once the project is ready:

1. In the left sidebar, click the **gear icon (Project Settings)**, then
   **API**.
2. You'll see three values you need. Keep this browser tab open — you'll
   copy these into a file in a few minutes:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon / public** key (a long string starting with `eyJ...`)
   - **service_role** key (also starts with `eyJ...` — **this one is
     secret**, treat it like a password, never share it or put it in
     public code)

### Run the database migration

This creates all the tables the app needs (meetings, users, participants,
etc.).

1. In the Supabase dashboard, click the **SQL Editor** icon in the left
   sidebar.
2. Click **New query**.
3. Back in VS Code, open the file `supabase/migrations/0001_init.sql`,
   select all its contents (`Cmd+A` / `Ctrl+A`), and copy it (`Cmd+C` /
   `Ctrl+C`).
4. Paste it into the Supabase SQL Editor.
5. Click **Run** (bottom right, or `Cmd+Enter` / `Ctrl+Enter`).

You should see "Success. No rows returned" at the bottom. If you instead
see a red error, double check you copied the *entire* file, from the very
first line to the very last.

**✅ Checkpoint:** Click **Table Editor** in the left sidebar — you should
now see tables named `users`, `meetings`, `meeting_recurrence`,
`meeting_participants`, and `meeting_invitations`.

### Turn on email sign-in

1. In the left sidebar, click **Authentication**, then **Providers**.
2. Confirm **Email** is enabled (it usually is by default).
3. Click **URL Configuration** (still under Authentication).
4. Set **Site URL** to `http://localhost:3000` for now — we'll update this
   to your real web address once we deploy in Part 7.
5. Under **Redirect URLs**, add `http://localhost:3000/**` (the `**` means
   "anything after this").
6. Click **Save**.

**✅ Checkpoint:** Supabase is fully set up. You have a Project URL, an
anon key, and a service_role key saved somewhere you can copy from.

---

## Part 4 — Get a test video server (Jitsi)

For local testing, we'll use a **public** Jitsi server so you don't have to
set up your own yet. This is fine for trying things out, but **not for
real use** — see Part 8 for setting up your own private one later.

For now, all you need to do is remember this value:

```
meet.jit.si
```

That's a free public Jitsi server anyone can use for testing. We'll plug
it into your configuration in the next step.

---

## Part 5 — Configure and run the app locally

### Create your environment file

In VS Code's file sidebar, right-click the `team-meet` root folder (the
top level, next to `package.json`) and choose **New File**. Name it
exactly:

```
.env.local
```

(Note the leading dot — that's important, and it's why it might not show
up if you search for "env" without the dot.)

Paste this into the new file, then **replace the placeholder values** with
your real Supabase values from Part 3:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

NEXT_PUBLIC_JITSI_DOMAIN=meet.jit.si
```

Notice `JITSI_INTERNAL_SECRET` isn't in this list — leave it out entirely
for now. Without it, the app connects to Jitsi without a signed token,
which is exactly what works with the public `meet.jit.si` server for
testing. We'll add it back in Part 8 when you set up your own private
Jitsi server.

Save the file (`Cmd+S` / `Ctrl+S`).

### Start the app

Back in the VS Code terminal:

```bash
npm run dev
```

Wait for it to print something like:

```
▲ Next.js 14.2.5
- Local:        http://localhost:3000

✓ Ready in 2.1s
```

### Open it in your browser

Go to **http://localhost:3000**. You should land on a Dashboard page that
says "Welcome" with a "Create meeting" button.

**✅ Checkpoint:** The app loads in your browser with no error page.

### Test the full flow, start to finish

This is the important part — actually try it, don't just look at it.

1. **Create a meeting.** Click **Create meeting**. Since you're not
   signed in yet, it'll show a sign-in box first.
2. **Sign in.** Type your own email address and click **Send sign-in
   link**. Check your email — a magic link will arrive within a minute or
   two (check spam if it doesn't show up). Click the link; it'll bring you
   back to the app, now signed in.
3. **Fill out the meeting form.** Give it a title, pick a date/time close
   to now (so it shows as "happening now" or "upcoming"), leave everything
   else at its defaults, and click **Create meeting**.
4. **You'll land on the meeting's detail page.** Click **Join meeting**.
5. **Type a display name** and click **Join now**. You should see the
   Jitsi video call screen — it'll ask for camera/microphone permission in
   your browser; allow it, and you should see yourself on camera.
6. **Try screen share, chat, and raise hand** in the toolbar at the bottom
   — all should work, since this app gives every participant equal
   permissions.
7. **Click the red hang-up button** to leave.
8. **Check the Dashboard and Calendar pages** — your meeting should show
   up in both.

**✅ Checkpoint:** You created a meeting, joined it, saw your own video,
and left — all working end-to-end on your own computer.

### Stopping the app

When you're done testing, go back to the terminal and press `Ctrl+C` to
stop the dev server.

### Troubleshooting

| Problem | Likely fix |
|---|---|
| Blank page / "This site can't be reached" | Make sure `npm run dev` is still running in the terminal and didn't print an error. |
| "Failed to load meetings" or similar red text in the app | Double-check your `.env.local` values exactly match what's in Supabase Settings → API — a single typo'd character breaks it. |
| Magic link email never arrives | Check spam. Also confirm Authentication → Providers → Email is enabled in Supabase. |
| Sign-in link opens but says session/redirect error | Make sure `http://localhost:3000/**` is in Supabase's Redirect URLs (Part 3). |
| Camera/mic doesn't work in the meeting | Make sure you clicked "Allow" on your browser's permission prompt. Try a different browser (Chrome and Firefox both work well) if it's stuck. |
| Terminal shows errors mentioning "module not found" | Run `npm install` again — something didn't finish installing. |

---

## Part 6 — Put the code on GitHub

Vercel deploys your app by connecting to a GitHub repository, so we need
to get your code there first.

### Create a GitHub account (if you don't have one)

Go to **https://github.com** and sign up — it's free.

### Create a new empty repository

1. Once logged in, click the **+** icon top-right → **New repository**.
2. **Repository name**: `team-meet` (or whatever you like).
3. Leave it **Public** or set it **Private** — either works for Vercel.
   Private is a reasonable default since this contains your project.
4. **Do not** check "Add a README" or any other initialization option —
   we already have those files. Leave the repository empty.
5. Click **Create repository**. GitHub will show you a page with some
   commands — keep that page open, you'll need the URL from it.

### Push your code

Back in the VS Code terminal, run these one at a time (press Enter after
each, wait for it to finish before typing the next):

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
```

Now copy the "remote add" command from the GitHub page you kept open — it
looks like this, but with **your** username and repository name:

```bash
git remote add origin https://github.com/your-username/team-meet.git
git push -u origin main
```

If this is your first time using Git, it may open a browser window asking
you to sign in to GitHub to authorize the push — do that, then come back
to the terminal.

**✅ Checkpoint:** Refresh the GitHub page for your repository in your
browser — you should now see all your project's files listed there.

> **Note:** Your `.env.local` file with your real Supabase keys will
> **not** be pushed to GitHub — the `.gitignore` file in this project
> already excludes it on purpose, so your secrets stay off GitHub. You'll
> enter them directly into Vercel's dashboard in the next part instead.

---

## Part 7 — Deploy to Vercel

### Create your account

Go to **https://vercel.com** and click **Sign Up**. Choose **Continue
with GitHub** — this is the easiest option since it lets Vercel see your
repositories directly.

### Import your project

1. On the Vercel dashboard, click **Add New…** → **Project**.
2. You'll see a list of your GitHub repositories — find `team-meet` and
   click **Import**.
3. Vercel will auto-detect it as a Next.js project. You don't need to
   change any build settings.

### Add your environment variables

Before clicking deploy, scroll to the **Environment Variables** section on
this same page. Add each of the following one at a time (type the name,
type the value, click **Add**):

| Name | Value |
|---|---|
| `NEXT_PUBLIC_APP_URL` | Leave this for now — we'll come back and set it after your first deploy, once you know your real URL. You can put `https://placeholder.vercel.app` temporarily. |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL from Part 3 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key from Part 3 |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase service_role key from Part 3 |
| `NEXT_PUBLIC_JITSI_DOMAIN` | `meet.jit.si` for now (same as local testing) |

### Deploy

Click **Deploy**. Vercel will build and deploy your app — this takes
1–3 minutes. You'll see a progress log; wait for it to say "Congratulations!"
with a screenshot of your live site.

### Get your real URL and finish setup

1. Click **Continue to Dashboard**, then **Visit** to open your live site
   — the address will look like `https://team-meet-yourname.vercel.app`.
   Copy this URL.
2. Go back to your Vercel project → **Settings** → **Environment
   Variables**, find `NEXT_PUBLIC_APP_URL`, and edit it to your real URL
   (e.g. `https://team-meet-yourname.vercel.app`, no trailing slash).
3. Go to **Deployments**, click the **⋯** menu on the latest deployment,
   and click **Redeploy** so the app picks up the corrected value.
4. Now update Supabase to match: back in the Supabase dashboard →
   **Authentication → URL Configuration**:
   - Set **Site URL** to your real Vercel URL.
   - Add `https://team-meet-yourname.vercel.app/**` under **Redirect
     URLs** (keep the `localhost` one too, so local dev still works).
   - Click **Save**.

### Test the live site

Visit your real Vercel URL and repeat the same test from Part 5: sign in
with the magic link, create a meeting, join it, check your camera works.

**✅ Checkpoint:** Your app is live on the internet at a real URL, and you
can create and join meetings from it, from any device.

### Troubleshooting

| Problem | Likely fix |
|---|---|
| Build fails on Vercel | Click into the failed deployment's build log and read the red error text — it'll usually point to a specific file. Feel free to paste that error back to me. |
| Sign-in link redirects to an error page | Double-check the Redirect URLs step above — the `/**` wildcard and exact URL matter. |
| App loads but says it can't reach the database | Re-check that all three Supabase environment variables were entered correctly in Vercel (no extra spaces, no quotes around the values). |

---

## Part 8 — Set up your own private Jitsi server (when you're ready for real use)

Everything above uses the public `meet.jit.si` server, which is fine for
testing but not for real team meetings — it's a shared public server with
no relationship to this app's access rules (anyone who guesses your
meeting's room name could theoretically join directly at `meet.jit.si`,
bypassing your app entirely).

When you're ready to move past testing, follow **`docs/JITSI_DEPLOYMENT.md`**
in this project — it walks through renting a small server (a VPS),
installing Jitsi on it with Docker, and turning on signed-token
authentication so only this app can hand out valid meeting access. That
guide is written at the same step-by-step level as this one.

Once that's running, update these two environment variables (both in
`.env.local` for local dev, and in Vercel's Environment Variables for
production) and redeploy:

```bash
NEXT_PUBLIC_JITSI_DOMAIN=meet.yourdomain.com
JITSI_INTERNAL_SECRET=<the secret you generated in that guide>
```

---

## Quick reference — what to do next time

Once everything above is set up once, here's your day-to-day workflow:

**To work on the app locally:**
```bash
cd team-meet
npm run dev
```
Then open http://localhost:3000.

**To deploy a change:**
```bash
git add .
git commit -m "Describe what you changed"
git push
```
Vercel automatically redeploys within a minute or two of any push to your
`main` branch — no manual redeploy step needed after this first time.

---

If you get stuck on any specific step or see an error message you don't
understand, paste it to me along with which Part/step you're on and I'll
help you work through it.
