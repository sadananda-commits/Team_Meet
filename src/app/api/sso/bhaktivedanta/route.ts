import { NextRequest, NextResponse } from 'next/server';
import { verifyBhaktivedantaSsoToken } from '@/lib/sso';
import { getServiceRoleClient } from '@/lib/supabase/server';

// Strip any trailing slash so `${APP_URL}/dashboard` below can't become
// `.../dashboard/` — but this can't protect against APP_URL itself being
// set to the wrong thing (e.g. including "/dashboard"). Set
// NEXT_PUBLIC_APP_URL to the bare origin only, no path — see
// docs/ENVIRONMENT.md.
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

function errorPage(message: string) {
  // A plain HTML page rather than JSON: this endpoint is only ever reached
  // via a full-page browser redirect (never fetch()), so there's no
  // frontend around to parse a JSON error — the person needs something
  // readable directly in the browser, with a way back.
  return new NextResponse(
    `<!doctype html><html><head><meta charset="utf-8"><title>Sign-in failed</title></head>
     <body style="font-family:system-ui;max-width:32rem;margin:4rem auto;text-align:center;color:#14171F">
       <h1 style="font-size:1.25rem">Couldn't sign you in</h1>
       <p style="color:#626878">${message}</p>
       <p><a href="https://bhaktivedanta.vercel.app/portal" style="color:#3B4CCA">Return to the portal</a></p>
     </body></html>`,
    { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

/**
 * Completes single sign-on from the Bhaktivedanta portal. This route is
 * only ever reached via a full-page redirect chain, never called directly
 * by the frontend:
 *
 *   Bhaktivedanta /api/{student,parent}/teammeet-sso
 *     → redirects here with a short-lived signed token
 *     → this route verifies it, ensures a matching Supabase user exists,
 *       and mints a one-time Supabase sign-in link
 *     → redirects to that link (on Supabase's own domain)
 *     → Supabase verifies it and redirects to /dashboard with a session
 *     → the browser lands on /dashboard already signed in
 *
 * No password, magic-link email, or manual sign-in step is ever shown to
 * the person — the only thing that gates this is the signed token, which
 * only the Bhaktivedanta portal's server can produce (see src/lib/sso.ts).
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token');
  if (!token) {
    return errorPage('This sign-in link is missing its token.');
  }

  let payload;
  try {
    payload = verifyBhaktivedantaSsoToken(token);
  } catch (err) {
    return errorPage(
      err instanceof Error
        ? `Your sign-in link ${err.message.includes('expired') ? 'has expired — go back and click "Weekly Scheduler" again.' : 'is invalid.'}`
        : 'Your sign-in link is invalid.'
    );
  }

  const supabase = getServiceRoleClient();
  const redirectTo = `${APP_URL}/dashboard`;

  // generateLink for an existing user just signs them in; if this is the
  // person's first time reaching Team Meet, create the Supabase user first
  // (email pre-confirmed, since Bhaktivedanta already vouched for their
  // identity — they don't need to click a confirmation email on top of
  // that) and then generate the link.
  let linkResult = await supabase.auth.admin.generateLink({
    type: 'magiclink',
    email: payload.email,
    options: { redirectTo },
  });

  if (linkResult.error) {
    const { error: createError } = await supabase.auth.admin.createUser({
      email: payload.email,
      email_confirm: true,
      user_metadata: { name: payload.name, source: 'bhaktivedanta-portal', role: payload.role },
    });

    // Ignore "already registered" races (e.g. a double-click) and retry the
    // link generation either way; any other creation failure is fatal.
    if (createError && !createError.message?.toLowerCase().includes('already')) {
      return errorPage(`Could not create your Team Meet account: ${createError.message}`);
    }

    linkResult = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: payload.email,
      options: { redirectTo },
    });

    if (linkResult.error) {
      return errorPage(`Could not sign you in: ${linkResult.error.message}`);
    }
  }

  const actionLink = linkResult.data?.properties?.action_link;
  if (!actionLink) {
    return errorPage('Could not generate a sign-in link.');
  }

  return NextResponse.redirect(actionLink);
}
