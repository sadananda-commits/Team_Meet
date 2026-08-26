import type { Meeting, MeetingRecurrence, MeetingType, MeetingVisibility, RecurrenceFrequency } from './database';

export interface CreateMeetingInput {
  title: string;
  description?: string;
  start_datetime: string; // ISO 8601
  duration_minutes: number;
  timezone: string;
  max_participants?: number; // default 15
  meeting_type: MeetingType;
  visibility: MeetingVisibility;
  room_name?: string; // auto-generated if omitted
  recurrence?: {
    frequency: RecurrenceFrequency;
    interval: number;
    days_of_week?: number[];
    recurrence_end_date?: string;
  };
}

export interface UpdateMeetingInput extends Partial<CreateMeetingInput> {
  is_active?: boolean;
}

export interface JoinMeetingRequest {
  display_name: string;
}

export interface JoinMeetingResponse {
  allowed: boolean;
  reason?: 'meeting_full' | 'not_authorized' | 'meeting_not_found' | 'ok';
  jitsi: {
    domain: string;
    room_name: string;
    display_name: string;
    jwt?: string; // present only when the self-hosted Jitsi requires signed JWTs
  } | null;
  participant_id?: string; // meeting_participants.id, used to precisely mark this join as left
  participant_count: number;
  max_participants: number;
}

export interface ApiError {
  error: string;
  code?: string;
}

export interface MeetingListResponse {
  meetings: (Meeting & { recurrence: MeetingRecurrence | null })[];
}
