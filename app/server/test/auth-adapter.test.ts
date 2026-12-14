import assert from 'node:assert/strict';
import test from 'node:test';
import { neonAuthAdapter } from '../src/modules/auth/auth.adapter.js';
import { AuthVerificationError } from '../src/modules/auth/auth.types.js';
import { clearAuthEnvironment, createTestToken, mockJwksFetch, setAuthEnvironment } from './helpers.js';

test('auth adapter rejects a request without credentials', async () => {
    clearAuthEnvironment();

    await assert.rejects(
        neonAuthAdapter.verifyRequest({ headers: {} }),
        (error: AuthVerificationError) => error.code === 'AUTH_MISSING_CREDENTIAL',
    );
});

test('auth adapter verifies a valid Neon Auth bearer JWT and derives identity from sub', async () => {
    setAuthEnvironment();
    const fixture = await createTestToken({ subject: 'user-from-token' });
    const restoreFetch = mockJwksFetch(fixture.jwks);

    try {
        const identity = await neonAuthAdapter.verifyRequest({
            headers: { authorization: `Bearer ${fixture.token}` },
        });

        assert.equal(identity.authUserId, 'user-from-token');
        assert.equal(identity.sessionId, 'test-session-id');
        assert.equal(identity.transport, 'bearer');
    } finally {
        restoreFetch();
        clearAuthEnvironment();
    }
});

test('auth adapter rejects an expired bearer JWT', async () => {
    setAuthEnvironment();
    const fixture = await createTestToken({ expiresAt: '1 second ago' });
    const restoreFetch = mockJwksFetch(fixture.jwks);

    try {
        await assert.rejects(
            neonAuthAdapter.verifyRequest({
                headers: { authorization: `Bearer ${fixture.token}` },
            }),
            (error: AuthVerificationError) => error.code === 'AUTH_INVALID_CREDENTIAL',
        );
    } finally {
        restoreFetch();
        clearAuthEnvironment();
    }
});

test('auth adapter resolves a Neon Auth cookie session without exposing provider payloads', async () => {
    setAuthEnvironment();
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => new Response(JSON.stringify({
        session: { id: 'cookie-session-id' },
        user: { id: 'cookie-user-id', email: 'private@example.test' },
    }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
    });

    try {
        const identity = await neonAuthAdapter.verifyRequest({
            headers: { cookie: 'better-auth.session_token=opaque-value' },
        });

        assert.deepEqual(identity, {
            authUserId: 'cookie-user-id',
            sessionId: 'cookie-session-id',
            claims: {},
            transport: 'cookie',
        });
    } finally {
        globalThis.fetch = originalFetch;
        clearAuthEnvironment();
    }
});
