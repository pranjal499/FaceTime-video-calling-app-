import { z } from 'zod';

export const meetingSocketPayloadSchema = z.object({
    meetingId: z.uuid(),
}).strict();

export const signalingPayloadSchema = z.object({
    meetingId: z.uuid(),
    type: z.enum(['offer', 'answer', 'ice-candidate']),
    payload: z.unknown(),
}).strict();

export const emptyPayloadSchema = z.object({}).strict();
