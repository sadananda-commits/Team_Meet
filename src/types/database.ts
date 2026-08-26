/**
 * Domain types mirroring the Supabase/PostgreSQL schema.
 * Keep these in sync with supabase/migrations/*.sql
 */

export type MeetingType = 'one_time' | 'recurring';

export type MeetingVisibility = 'anyone_with_link' | 'members_only' | 'invite_only';

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'custom';

export type InvitationStatus = 'pending' | 'accepted' | 'declined';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Meeting {
  id: string;
  title: string;
  description: string | null;
  room_name: string;
  meeting_type: MeetingType;
  start_datetime: string; // ISO 8601, stored in UTC
  duration_minutes: number;
  timezone: string; // IANA tz, e.g. "Europe/Copenhagen"
  max_participants: number;
  visibility: MeetingVisibility;
  created_by: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MeetingRecurrence {
  id: string;
  meeting_id: string;
  frequency: RecurrenceFrequency;
  interval: number; // e.g. every 2 weeks
  days_of_week: number[] | null; // 0 (Sun) - 6 (Sat), for weekly/custom
  recurrence_end_date: string | null; // ISO date, null = no end
}

export interface MeetingParticipant {
  id: string;
  meeting_id: string;
  user_id: string | null; // null for anonymous "anyone with link" joins
  display_name: string;
  joined_at: string;
  left_at: string | null;
  total_duration: number | null; // seconds
}

export interface MeetingInvitation {
  id: string;
  meeting_id: string;
  email: string;
  invitation_token: string;
  status: InvitationStatus;
  created_at: string;
}

/** A meeting joined with its recurrence rule, for calendar/list rendering. */
export interface MeetingWithRecurrence extends Meeting {
  recurrence: MeetingRecurrence | null;
}

/** A computed, single occurrence of a (possibly recurring) meeting on the calendar. */
export interface MeetingOccurrence {
  meeting: MeetingWithRecurrence;
  occurrence_start: string; // ISO 8601 UTC, this specific instance's start time
  occurrence_end: string;
}

export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: Partial<User> & Pick<User, 'name' | 'email'>;
        Update: Partial<User>;
        Relationships: [];
      };
      meetings: {
        Row: Meeting;
        Insert: Partial<Meeting> &
          Pick<Meeting, 'title' | 'room_name' | 'meeting_type' | 'start_datetime' | 'duration_minutes' | 'timezone' | 'created_by'>;
        Update: Partial<Meeting>;
        Relationships: [];
      };
      meeting_recurrence: {
        Row: MeetingRecurrence;
        Insert: Partial<MeetingRecurrence> & Pick<MeetingRecurrence, 'meeting_id' | 'frequency' | 'interval'>;
        Update: Partial<MeetingRecurrence>;
        Relationships: [];
      };
      meeting_participants: {
        Row: MeetingParticipant;
        Insert: Partial<MeetingParticipant> & Pick<MeetingParticipant, 'meeting_id' | 'display_name'>;
        Update: Partial<MeetingParticipant>;
        Relationships: [];
      };
      meeting_invitations: {
        Row: MeetingInvitation;
        Insert: Partial<MeetingInvitation> & Pick<MeetingInvitation, 'meeting_id' | 'email'>;
        Update: Partial<MeetingInvitation>;
        Relationships: [];
      };
    };
    Views: {};
    Functions: {};
    Enums: {};
    CompositeTypes: {};
  };
}
