import { z } from 'zod';

export const recurrenceSchema = z.object({
  frequency: z.enum(['daily', 'weekly', 'monthly', 'custom']),
  interval: z.number().int().min(1).max(52).default(1),
  days_of_week: z.array(z.number().int().min(0).max(6)).optional(),
  recurrence_end_date: z.string().datetime().optional().or(z.string().date().optional()),
});

// Base object shape, kept separate from .refine() so it can still be
// .partial()'d for the update schema below (ZodEffects, which .refine()
// produces, doesn't support .partial()).
const meetingFieldsSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(2000).optional(),
  start_datetime: z.string().datetime({ message: 'start_datetime must be ISO 8601' }),
  duration_minutes: z.number().int().min(5).max(480),
  timezone: z.string().min(1, 'Timezone is required'),
  max_participants: z.number().int().min(1).max(15).default(15),
  meeting_type: z.enum(['one_time', 'recurring']),
  visibility: z.enum(['anyone_with_link', 'members_only', 'invite_only']),
  room_name: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'room_name may only contain lowercase letters, numbers, and hyphens')
    .min(3)
    .max(80)
    .optional(),
  recurrence: recurrenceSchema.optional(),
});

export const createMeetingSchema = meetingFieldsSchema.refine(
  (data) => data.meeting_type !== 'recurring' || !!data.recurrence,
  {
    message: 'recurrence is required when meeting_type is "recurring"',
    path: ['recurrence'],
  }
);

export const updateMeetingSchema = meetingFieldsSchema.partial().extend({
  is_active: z.boolean().optional(),
});

export const joinMeetingSchema = z.object({
  display_name: z.string().trim().min(1, 'display_name is required').max(100),
});

export type CreateMeetingParsed = z.infer<typeof createMeetingSchema>;
export type UpdateMeetingParsed = z.infer<typeof updateMeetingSchema>;
export type JoinMeetingParsed = z.infer<typeof joinMeetingSchema>;
