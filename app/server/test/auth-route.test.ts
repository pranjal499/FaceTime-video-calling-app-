import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { clearAuthEnvironment } from './helpers.js';

test('GET /api/auth/me rejects unauthenticated callers', async () => {
    clearAuthEnvironment();
    const { default: app } = await import('../src/app.js');
    const server = createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');

    try {
        const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/me`);
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), {
            error: {
                code: 'AUTH_MISSING_CREDENTIAL',
                message: 'Authentication is required for this resource.',
            },
        });
    } finally {
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});

test('POST /api/user/sync rejects unauthenticated callers before database access', async () => {
    clearAuthEnvironment();
    const { default: app } = await import('../src/app.js');
    const server = createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');

    try {
        const response = await fetch(`http://127.0.0.1:${address.port}/api/user/sync`, {
            method: 'POST',
        });
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), {
            error: {
                code: 'AUTH_MISSING_CREDENTIAL',
                message: 'Authentication is required for this resource.',
            },
        });
    } finally {
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});

test('meeting routes reject unauthenticated creation and listing requests', async () => {
    clearAuthEnvironment();
    const { default: app } = await import('../src/app.js');
    const server = createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');

    try {
        const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/meetings`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title: 'forged meeting' }),
        });
        const listResponse = await fetch(`http://127.0.0.1:${address.port}/api/meetings`);

        assert.equal(createResponse.status, 401);
        assert.equal(listResponse.status, 401);
        assert.equal((await createResponse.json()).error.code, 'AUTH_MISSING_CREDENTIAL');
        assert.equal((await listResponse.json()).error.code, 'AUTH_MISSING_CREDENTIAL');
    } finally {
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});

test('GET /api/auth/me rejects malformed bearer credentials without leaking details', async () => {
    process.env.NEON_AUTH_BASE_URL = 'https://auth.example.test/auth';
    process.env.NEON_AUTH_JWKS_URL = 'https://auth.example.test/auth/jwks';
    const { default: app } = await import('../src/app.js');
    const server = createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');

    try {
        const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/me`, {
            headers: { authorization: 'Bearer not-a-jwt' },
        });
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), {
            error: {
                code: 'AUTH_INVALID_CREDENTIAL',
                message: 'The supplied authentication credential is invalid.',
            },
        });
    } finally {
        clearAuthEnvironment();
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});
