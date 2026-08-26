import { NextRequest, NextResponse } from 'next/server';
import { getRequestActor } from '@/lib/auth';
import { getServerClient, getServiceRoleClient } from '@/lib/supabase/server';
import { generateUniqueRoomName } from '@/lib/room-name';
import { createMeetingSchema } from '@/lib/validation';
import type { ApiError, MeetingListResponse } from '@/types/api';

// ---------------------------------------------------------------------------
// POST /api/meetings — create a one-time or recurring meeting
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest) {
  try {
    const actor = await getRequestActor(request);

    if (!actor.isAuthenticated || !actor.userId) {
      return NextResponse.json<ApiError>({ error: 'Authentication required to create a meeting.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createMeetingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiError>(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '), code: 'validation_error' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = getServerClient(actor.accessToken ?? undefined);

    const roomName = input.room_name ?? (await generateUniqueRoomName(supabase, input.title));

    const { data: meeting, error: insertError } = await supabase
      .from('meetings')
      .insert({
        title: input.title,
        description: input.description ?? null,
        room_name: roomName,
        meeting_type: input.meeting_type,
        start_datetime: input.start_datetime,
        duration_minutes: input.duration_minutes,
        timezone: input.timezone,
        max_participants: input.max_participants ?? 15,
        visibility: input.visibility,
        created_by: actor.userId,
        is_active: true,
      })
      .select()
      .single();

    if (insertError || !meeting) {
      return NextResponse.json<ApiError>({ error: insertError?.message ?? 'Failed to create meeting.' }, { status: 500 });
    }

    // Persist recurrence configuration, if any. The room name generated above
    // is reused for every occurrence, which is what keeps recurring meeting
    // links stable (see src/lib/recurrence.ts).
    if (input.meeting_type === 'recurring' && input.recurrence) {
      const { error: recurrenceError } = await supabase.from('meeting_recurrence').insert({
        meeting_id: meeting.id,
        frequency: input.recurrence.frequency,
        interval: input.recurrence.interval,
        days_of_week: input.recurrence.days_of_week ?? null,
        recurrence_end_date: input.recurrence.recurrence_end_date ?? null,
      });

      if (recurrenceError) {
        // Roll back the meeting so we don't leave an orphaned "recurring"
        // meeting with no recurrence row.
        await getServiceRoleClient().from('meetings').delete().eq('id', meeting.id);
        return NextResponse.json<ApiError>({ error: `Failed to save recurrence: ${recurrenceError.message}` }, { status: 500 });
      }
    }

    return NextResponse.json({ meeting }, { status: 201 });
  } catch (err) {
    // Catches anything unexpected (e.g. a thrown error from a helper like
    // generateUniqueRoomName) so the client always gets valid JSON back,
    // never an empty/HTML error page it can't parse.
    return NextResponse.json<ApiError>(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// GET /api/meetings — list meetings visible to the caller, with recurrence
// Query params: ?filter=today|week|upcoming|past|recurring|one_time
// ---------------------------------------------------------------------------
export async function GET(request: NextRequest) {
  try {
    const actor = await getRequestActor(request);
    const supabase = getServerClient(actor.accessToken ?? undefined);

    const { searchParams } = new URL(request.url);
    const filter = searchParams.get('filter');

    let query = supabase
      .from('meetings')
      .select('*, recurrence:meeting_recurrence(*)')
      .eq('is_active', true)
      .order('start_datetime', { ascending: true });

    const now = new Date().toISOString();

    switch (filter) {
      case 'past':
        query = query.lt('start_datetime', now).order('start_datetime', { ascending: false });
        break;
      case 'upcoming':
        query = query.gte('start_datetime', now);
        break;
      case 'recurring':
        query = query.eq('meeting_type', 'recurring');
        break;
      case 'one_time':
        query = query.eq('meeting_type', 'one_time');
        break;
      // 'today' and 'week' are date-range filters best computed against the
      // expanded occurrence list (recurring meetings need RRULE expansion),
      // so the calendar/meetings page applies those client-side using
      // src/lib/recurrence.ts against this unfiltered result set.
      default:
        break;
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json<ApiError>({ error: error.message }, { status: 500 });
    }

    // Supabase returns the joined recurrence as an array; normalize to a
    // single object-or-null to match MeetingWithRecurrence.
    const meetings = (data ?? []).map((m: any) => ({
      ...m,
      recurrence: Array.isArray(m.recurrence) ? m.recurrence[0] ?? null : m.recurrence ?? null,
    }));

    return NextResponse.json<MeetingListResponse>({ meetings });
  } catch (err) {
    return NextResponse.json<ApiError>(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      { status: 500 }
    );
  }
}
