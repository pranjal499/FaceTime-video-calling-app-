import assert from 'node:assert/strict';
import test from 'node:test';
import { verifySocketHandshake } from '../src/realtime/socket.auth.js';
import { AuthVerificationError } from '../src/modules/auth/auth.types.js';
import { clearAuthEnvironment, createTestToken, mockJwksFetch, setAuthEnvironment } from './helpers.js';

test('Socket handshake verifies the Neon JWT and returns trusted identity', async () => {
    setAuthEnvironment();
    const fixture = await createTestToken({ subject: 'user-realtime' });
    const restoreFetch = mockJwksFetch(fixture.jwks);
    try {
        const identity = await verifySocketHandshake({
            id: 'socket-1',
            data: {} as never,
            handshake: { auth: { token: fixture.token }, headers: {} },
            on() { return undefined; },
            emit() { return true; },
            join() { return undefined; },
            leave() { return undefined; },
            to() { return { emit() { return true; } }; },
            disconnect() { return undefined; },
        });
        assert.equal(identity.authUserId, 'user-realtime');
        assert.equal(identity.transport, 'bearer');
    } finally {
        restoreFetch();
        clearAuthEnvironment();
    }
});

test('Socket handshake rejects missing credentials without exposing credential details', async () => {
    setAuthEnvironment();
    try {
        await assert.rejects(
            verifySocketHandshake({
                id: 'socket-2', data: {} as never, handshake: { auth: {}, headers: {} },
                on() { return undefined; }, emit() { return true; }, join() {}, leave() {},
                to() { return { emit() { return true; } }; }, disconnect() {},
            }),
            (error: unknown) => error instanceof AuthVerificationError && error.code === 'AUTH_MISSING_CREDENTIAL',
        );
    } finally {
        clearAuthEnvironment();
    }
});
