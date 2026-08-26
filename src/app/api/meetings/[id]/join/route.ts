import { NextRequest, NextResponse } from 'next/server';
import { getRequestActor, generateAnonymousId } from '@/lib/auth';
import { getServerClient, getServiceRoleClient } from '@/lib/supabase/server';
import { signJitsiToken, getJitsiDomain } from '@/lib/jitsi';
import { joinMeetingSchema } from '@/lib/validation';
import type { ApiError, JoinMeetingResponse } from '@/types/api';

interface RouteParams {
  // NOTE: Next.js requires the same dynamic-segment name across sibling
  // routes at this path level (/api/meetings/[x]/...). The sibling
  // /api/meetings/[id]/route.ts uses this segment as the meeting's UUID;
  // join/leave use it as the meeting's room_name instead — both arrive as
  // params.id. Look up by whichever this route needs, not by literal id.
  params: { id: string };
}

/**
 * Hostless join.
 *
 * There is deliberately no concept of "the host must start the meeting
 * first" anywhere in this route. The FIRST authorized participant to hit
 * this endpoint for a scheduled occurrence is able to join and the Jitsi
 * room simply comes into existence on demand — Jitsi itself has no notion
 * of a waiting host either. Authorization is entirely a function of the
 * meeting's `visibility` setting and (for invite_only) the caller's
 * identity, never of who created the meeting.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const roomName = params.id;
    const body = await request.json().catch(() => ({}));
    const parsed = joinMeetingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json<ApiError>(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '), code: 'validation_error' },
        { status: 400 }
      );
    }

    const actor = await getRequestActor(request);
    // Service-role client: join must work for anonymous participants on
    // "anyone with link" meetings, and the participant-cap check must be
    // authoritative rather than subject to a per-user RLS view.
    const db = getServiceRoleClient();

    const { data: meeting, error: meetingError } = await db
      .from('meetings')
      .select('*')
      .eq('room_name', roomName)
      .eq('is_active', true)
      .maybeSingle();

    if (meetingError) {
      return NextResponse.json<ApiError>({ error: meetingError.message }, { status: 500 });
    }
    if (!meeting) {
      return NextResponse.json<JoinMeetingResponse>(
        { allowed: false, reason: 'meeting_not_found', jitsi: null, participant_count: 0, max_participants: 0 },
        { status: 404 }
      );
    }

    // --- Authorization: visibility check (no host required, ever) ---
    let authorized = false;
    if (meeting.visibility === 'anyone_with_link') {
      authorized = true;
    } else if (meeting.visibility === 'members_only') {
      authorized = actor.isAuthenticated;
    } else if (meeting.visibility === 'invite_only') {
      if (actor.isAuthenticated && actor.email) {
        const { data: invitation } = await db
          .from('meeting_invitations')
          .select('id, status')
          .eq('meeting_id', meeting.id)
          .eq('email', actor.email)
          .maybeSingle();
        authorized = !!invitation && invitation.status !== 'declined';
      }
      // The meeting creator can always get in even without a self-invitation row.
      if (actor.userId === meeting.created_by) {
        authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json<JoinMeetingResponse>(
        {
          allowed: false,
          reason: 'not_authorized',
          jitsi: null,
          participant_count: 0,
          max_participants: meeting.max_participants,
        },
        { status: 403 }
      );
    }

    // --- Participant cap check (authoritative, server-side) ---
    const { count, error: countError } = await db
      .from('meeting_participants')
      .select('id', { count: 'exact', head: true })
      .eq('meeting_id', meeting.id)
      .is('left_at', null);

    if (countError) {
      return NextResponse.json<ApiError>({ error: countError.message }, { status: 500 });
    }

    const currentCount = count ?? 0;
    if (currentCount >= meeting.max_participants) {
      return NextResponse.json<JoinMeetingResponse>(
        {
          allowed: false,
          reason: 'meeting_full',
          jitsi: null,
          participant_count: currentCount,
          max_participants: meeting.max_participants,
        },
        { status: 409 }
      );
    }

    // --- Record the join and mint Jitsi credentials ---
    const participantUserId = actor.userId; // null for anonymous joins, by design
    const anonId = participantUserId ? null : generateAnonymousId();

    const { data: participantRow, error: insertError } = await db
      .from('meeting_participants')
      .insert({
        meeting_id: meeting.id,
        user_id: participantUserId,
        display_name: parsed.data.display_name,
      })
      .select('id')
      .single();

    if (insertError || !participantRow) {
      return NextResponse.json<ApiError>({ error: `Failed to record join: ${insertError?.message ?? 'unknown error'}` }, { status: 500 });
    }

    const token = signJitsiToken({
      roomName: meeting.room_name,
      userId: participantUserId ?? anonId ?? generateAnonymousId(),
      displayName: parsed.data.display_name,
      // Every joiner gets equal permissions — no moderator/host distinction,
      // consistent with "the system must not depend on a traditional host."
      isModerator: true,
    });

    const response: JoinMeetingResponse = {
      allowed: true,
      reason: 'ok',
      jitsi: {
        domain: getJitsiDomain(),
        room_name: meeting.room_name,
        display_name: parsed.data.display_name,
        ...(token ? { jwt: token } : {}),
      },
      participant_id: participantRow.id,
      participant_count: currentCount + 1,
      max_participants: meeting.max_participants,
    };

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json<ApiError>({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, { status: 500 });
  }
}
