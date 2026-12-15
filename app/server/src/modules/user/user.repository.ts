import client from '../../infrastructure/database/prisma.js';
import type { ProfileUpdateInput } from './user.schema.js';

const publicUserSelect = {
    id: true,
    username: true,
    displayName: true,
    avatarUrl: true,
    createdAt: true,
    updatedAt: true,
} as const;

export class UserRepository {
    async upsertFromAuthIdentity(authUserId: string) {
        return client.user.upsert({
            where: { id: authUserId },
            create: { id: authUserId },
            update: {},
            select: publicUserSelect,
        });
    }

    async findById(authUserId: string) {
        return client.user.findUnique({
            where: { id: authUserId },
            select: publicUserSelect,
        });
    }

    async updateById(authUserId: string, data: ProfileUpdateInput) {
        const updateData = {
            ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
            ...(data.username !== undefined ? { username: data.username } : {}),
            ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        };

        return client.user.update({
            where: { id: authUserId },
            data: updateData,
            select: publicUserSelect,
        });
    }
}
