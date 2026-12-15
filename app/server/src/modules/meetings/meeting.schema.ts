import { z } from 'zod';

export const createMeetingSchema = z.object({
    title: z.string().trim().min(1).max(120).optional(),
    scheduledAt: z.iso.datetime().optional()
}).strict();

export const meetingIdSchema = z.object({
    meetingId: z.uuid(),
});

export const listMeetingsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z
        .enum(["SCHEDULED", "LIVE", "ENDED", "CANCELLED"])
        .optional()
});
