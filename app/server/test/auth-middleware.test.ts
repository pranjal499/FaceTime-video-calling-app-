import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { requireAuth } from '../src/modules/auth/auth.middleware.js';
import { clearAuthEnvironment } from './helpers.js';

function createResponse() {
    const result: { statusCode?: number; body?: unknown } = {};

    const response = {
        status(code: number) {
            result.statusCode = code;
            return response;
        },
        json(body: unknown) {
            result.body = body;
            return response;
        },
    } as unknown as Response;

    return { response, result };
}

test('requireAuth returns a stable 401 error for missing credentials', async () => {
    clearAuthEnvironment();
    const { response, result } = createResponse();
    let nextCalled = false;

    await requireAuth(
        { headers: {}, body: { authUserId: 'forged-user-id' } } as unknown as Request,
        response,
        () => { nextCalled = true; },
    );

    assert.equal(nextCalled, false);
    assert.equal(result.statusCode, 401);
    assert.deepEqual(result.body, {
        error: {
            code: 'AUTH_MISSING_CREDENTIAL',
            message: 'Authentication is required for this resource.',
        },
    });
});

test('requireAuth returns a safe error for malformed authorization headers', async () => {
    process.env.NEON_AUTH_BASE_URL = 'https://auth.example.test/auth';
    process.env.NEON_AUTH_JWKS_URL = 'https://auth.example.test/auth/jwks';
    const { response, result } = createResponse();
    let nextCalled = false;

    await requireAuth(
        { headers: { authorization: 'Basic credentials' } } as unknown as Request,
        response,
        () => { nextCalled = true; },
    );

    assert.equal(nextCalled, false);
    assert.equal(result.statusCode, 401);
    assert.deepEqual(result.body, {
        error: {
            code: 'AUTH_INVALID_CREDENTIAL',
            message: 'The supplied authentication credential is invalid.',
        },
    });

    clearAuthEnvironment();
});
