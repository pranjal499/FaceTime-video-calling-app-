import assert from 'node:assert/strict';
import test from 'node:test';
import { UserService } from '../src/modules/user/user.service.js';
import { profileUpdateSchema } from '../src/modules/user/user.schema.js';
import { UserServiceError } from '../src/modules/user/user.types.js';

const userId = '11111111-1111-4111-8111-111111111111';

function createFakeUser() {
    return {
        id: userId,
        username: null,
        displayName: null,
        avatarUrl: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };
}

test('user synchronization is idempotent for one verified provider identity', async () => {
    const calls: string[] = [];
    const fakeUser = createFakeUser();
    const service = new UserService({
        async upsertFromAuthIdentity(id) {
            calls.push(id);
            return fakeUser;
        },
        async findById() {
            return fakeUser;
        },
        async updateById() {
            return fakeUser;
        },
    });

    const first = await service.syncCurrentUser(userId);
    const second = await service.syncCurrentUser(userId);

    assert.deepEqual(first, second);
    assert.deepEqual(calls, [userId, userId]);
});

test('user synchronization rejects a non-UUID provider identity before database access', async () => {
    let repositoryCalled = false;
    const service = new UserService({
        async upsertFromAuthIdentity() {
            repositoryCalled = true;
            return createFakeUser();
        },
        async findById() {
            return null;
        },
        async updateById() {
            return createFakeUser();
        },
    });

    await assert.rejects(
        service.syncCurrentUser('client-controlled-id'),
        (error: UserServiceError) => error.code === 'INVALID_AUTH_USER_ID' && error.statusCode === 422,
    );
    assert.equal(repositoryCalled, false);
});

test('profile schema accepts supported fields and rejects unknown fields', () => {
    const valid = profileUpdateSchema.safeParse({
        displayName: 'Test User',
        username: 'test_user',
        avatarUrl: 'https://example.test/avatar.png',
    });
    const invalid = profileUpdateSchema.safeParse({
        displayName: 'Test User',
        email: 'should-not-be-updatable@example.test',
    });

    assert.equal(valid.success, true);
    assert.equal(invalid.success, false);
});

test('profile updates normalize username conflicts into a safe application error', async () => {
    const service = new UserService({
        async upsertFromAuthIdentity() {
            return createFakeUser();
        },
        async findById() {
            return createFakeUser();
        },
        async updateById() {
            throw { code: 'P2002' };
        },
    });

    await assert.rejects(
        service.updateCurrentUser(userId, { username: 'already_used' }),
        (error: UserServiceError) => error.code === 'USERNAME_TAKEN' && error.statusCode === 409,
    );
});
