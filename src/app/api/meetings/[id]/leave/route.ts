import { NextRequest, NextResponse } from 'next/server';
import { getServiceRoleClient } from '@/lib/supabase/server';
import type { ApiError } from '@/types/api';

interface RouteParams {
  // See the note in ../join/route.ts — this segment holds the room_name here.
  params: { id: string };
}

/**
 * Marks a participant as having left, freeing up their slot against the
 * meeting's max_participants cap and recording their attendance duration.
 * Called by the client when the user leaves the Jitsi room (button click,
 * tab close via beacon, or the Jitsi SDK's onReadyToClose/leave events).
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const roomName = params.id;
    const body = await request.json().catch(() => ({}));
    const participantId: string | undefined = body?.participant_id;

    const db = getServiceRoleClient();

    const { data: meeting, error: meetingError } = await db
      .from('meetings')
      .select('id')
      .eq('room_name', roomName)
      .maybeSingle();

    if (meetingError) {
      return NextResponse.json<ApiError>({ error: meetingError.message }, { status: 500 });
    }
    if (!meeting) {
      return NextResponse.json<ApiError>({ error: 'Meeting not found.' }, { status: 404 });
    }

    // Find the specific participant row if an id was given, otherwise fall
    // back to the caller's most recent still-active row for this meeting
    // (covers clients that didn't retain the participant id, e.g. a refresh).
    let query = db
      .from('meeting_participants')
      .select('id, joined_at')
      .eq('meeting_id', meeting.id)
      .is('left_at', null);

    query = participantId ? query.eq('id', participantId) : query.order('joined_at', { ascending: false }).limit(1);

    const { data: participant, error: findError } = await query.maybeSingle();

    if (findError) {
      return NextResponse.json<ApiError>({ error: findError.message }, { status: 500 });
    }
    if (!participant) {
      // Already marked as left, or never joined — not an error condition for
      // the client, just a no-op.
      return NextResponse.json({ ok: true, note: 'No active participant row found.' });
    }

    const leftAt = new Date();
    const joinedAt = new Date(participant.joined_at);
    const totalDurationSeconds = Math.max(0, Math.round((leftAt.getTime() - joinedAt.getTime()) / 1000));

    const { error: updateError } = await db
      .from('meeting_participants')
      .update({ left_at: leftAt.toISOString(), total_duration: totalDurationSeconds })
      .eq('id', participant.id);

    if (updateError) {
      return NextResponse.json<ApiError>({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, total_duration: totalDurationSeconds });
  } catch (err) {
    return NextResponse.json<ApiError>({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, { status: 500 });
  }
}
