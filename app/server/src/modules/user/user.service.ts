import { z } from 'zod';
import { UserRepository } from './user.repository.js';
import type { ProfileUpdateInput } from './user.schema.js';
import { UserServiceError } from './user.types.js';

const providerUserIdSchema = z.uuid();

function assertProviderUserId(authUserId: string) {
    if (!providerUserIdSchema.safeParse(authUserId).success) {
        throw new UserServiceError(
            'INVALID_AUTH_USER_ID',
            'The authenticated user identity is not compatible with the application user schema.',
            422,
        );
    }
}

function isUniqueConstraintError(error: unknown) {
    return error && typeof error === 'object' && 'code' in error && error.code === 'P2002';
}

export class UserService {
    constructor(private readonly repository: UserRepository) {}

    async syncCurrentUser(authUserId: string) {
        assertProviderUserId(authUserId);
        return this.repository.upsertFromAuthIdentity(authUserId);
    }

    async getCurrentUser(authUserId: string) {
        assertProviderUserId(authUserId);
        const user = await this.repository.findById(authUserId);

        if (!user) {
            throw new UserServiceError(
                'USER_NOT_FOUND',
                'Application user profile was not found. Sync the authenticated user first.',
                404,
            );
        }

        return user;
    }

    async updateCurrentUser(authUserId: string, data: ProfileUpdateInput) {
        assertProviderUserId(authUserId);

        try {
            return await this.repository.updateById(authUserId, data);
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new UserServiceError(
                    'USERNAME_TAKEN',
                    'That username is already in use.',
                    409,
                );
            }

            throw error;
        }
    }
}

export const userService = new UserService(new UserRepository());
