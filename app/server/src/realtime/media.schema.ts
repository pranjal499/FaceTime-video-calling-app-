import { z } from 'zod';

export const mediaTransportPayloadSchema = z.object({
    meetingId: z.uuid(),
    direction: z.enum(['send', 'receive']),
}).strict();

export const mediaProducePayloadSchema = z.object({
    meetingId: z.uuid(),
    transportId: z.string().min(1).max(100),
    kind: z.enum(['audio', 'video']),
}).strict();

export const mediaConsumePayloadSchema = z.object({
    meetingId: z.uuid(),
    transportId: z.string().min(1).max(100),
    producerId: z.string().min(1).max(100),
}).strict();
