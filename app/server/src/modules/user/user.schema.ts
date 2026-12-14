import { z } from 'zod';

export const profileUpdateSchema = z.object({
    displayName: z.string().trim().min(1).max(100).nullable().optional(),
    username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/).nullable().optional(),
    avatarUrl: z.string().trim().url().max(2048).nullable().optional(),
}).strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
