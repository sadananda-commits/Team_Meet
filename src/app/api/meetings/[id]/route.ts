import { NextRequest, NextResponse } from 'next/server';
import { getRequestActor } from '@/lib/auth';
import { getServerClient } from '@/lib/supabase/server';
import { updateMeetingSchema } from '@/lib/validation';
import type { ApiError } from '@/types/api';

interface RouteParams {
  params: { id: string };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const actor = await getRequestActor(request);
    const supabase = getServerClient(actor.accessToken ?? undefined);

    const { data: meeting, error } = await supabase
      .from('meetings')
      .select('*, recurrence:meeting_recurrence(*)')
      .eq('id', params.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json<ApiError>({ error: error.message }, { status: 500 });
    }
    if (!meeting) {
      // RLS will also cause this branch for meetings the caller can't see,
      // which is the correct behavior — don't leak existence.
      return NextResponse.json<ApiError>({ error: 'Meeting not found.' }, { status: 404 });
    }

    const normalized = {
      ...meeting,
      recurrence: Array.isArray((meeting as any).recurrence)
        ? (meeting as any).recurrence[0] ?? null
        : (meeting as any).recurrence ?? null,
    };

    return NextResponse.json({ meeting: normalized });
  } catch (err) {
    return NextResponse.json<ApiError>({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const actor = await getRequestActor(request);
    if (!actor.isAuthenticated) {
      return NextResponse.json<ApiError>({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = updateMeetingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json<ApiError>(
        {
          error: parsed.error.issues.map((i: { path: (string | number)[]; message: string }) => `${i.path.join('.')}: ${i.message}`).join('; '),
          code: 'validation_error',
        },
        { status: 400 }
      );
    }

    const supabase = getServerClient(actor.accessToken ?? undefined);
    const { recurrence, ...meetingFields } = parsed.data;

    // RLS (meetings_update_owner) enforces that only the creator can update —
    // this update will simply affect 0 rows for anyone else.
    const { data: meeting, error } = await supabase
      .from('meetings')
      .update(meetingFields)
      .eq('id', params.id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json<ApiError>({ error: error.message }, { status: 500 });
    }
    if (!meeting) {
      return NextResponse.json<ApiError>({ error: 'Meeting not found or not permitted.' }, { status: 404 });
    }

    if (recurrence) {
      const { error: recurrenceError } = await supabase
        .from('meeting_recurrence')
        .upsert({ meeting_id: params.id, ...recurrence }, { onConflict: 'meeting_id' });

      if (recurrenceError) {
        return NextResponse.json<ApiError>({ error: `Failed to update recurrence: ${recurrenceError.message}` }, { status: 500 });
      }
    }

    return NextResponse.json({ meeting });
  } catch (err) {
    return NextResponse.json<ApiError>({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const actor = await getRequestActor(request);
    if (!actor.isAuthenticated) {
      return NextResponse.json<ApiError>({ error: 'Authentication required.' }, { status: 401 });
    }

    const supabase = getServerClient(actor.accessToken ?? undefined);

    // Soft delete: keep history/attendance intact, just stop it from
    // appearing as active and free up nothing else. RLS restricts this to
    // the meeting's creator.
    const { data: meeting, error } = await supabase
      .from('meetings')
      .update({ is_active: false })
      .eq('id', params.id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json<ApiError>({ error: error.message }, { status: 500 });
    }
    if (!meeting) {
      return NextResponse.json<ApiError>({ error: 'Meeting not found or not permitted.' }, { status: 404 });
    }

    return NextResponse.json({ meeting });
  } catch (err) {
    return NextResponse.json<ApiError>({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, { status: 500 });
  }
}
