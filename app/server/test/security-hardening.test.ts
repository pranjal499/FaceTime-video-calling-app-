import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import test from 'node:test';
import { createRateLimit } from '../src/modules/security/rate-limit.js';
import { createMeetingSchema } from '../src/modules/meetings/meeting.schema.js';
import { profileUpdateSchema } from '../src/modules/user/user.schema.js';

test('HTTP rate limiter returns a stable 429 response after the configured threshold', () => {
    const middleware = createRateLimit({ windowMs: 60_000, maxRequests: 1 });
    const request = { ip: '198.51.100.10', headers: {} } as any;
    const responses: Array<{ statusCode?: number; body?: unknown }> = [];
    const response = {
        setHeader() { return response; },
        status(code: number) { responses.push({ statusCode: code }); return response; },
        json(body: unknown) { responses.at(-1)!.body = body; return response; },
    } as any;
    let nextCalls = 0;

    middleware(request, response, () => { nextCalls += 1; });
    middleware(request, response, () => { nextCalls += 1; });

    assert.equal(nextCalls, 1);
    assert.deepEqual(responses[0], {
        statusCode: 429,
        body: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } },
    });
});

test('strict input schemas reject identity fields that could be used for spoofing', () => {
    assert.equal(createMeetingSchema.safeParse({ title: 'Call', hostId: 'another-user' }).success, false);
    assert.equal(profileUpdateSchema.safeParse({ username: 'valid_name', userId: 'another-user' }).success, false);
});

async function sourceFiles(directory: string): Promise<string[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) files.push(...await sourceFiles(path));
        else if (/\.(ts|tsx|js|jsx|css|html)$/.test(entry.name)) files.push(path);
    }
    return files;
}

test('browser source does not contain server-only secret configuration or private keys', async () => {
    const webSource = join(process.cwd(), '..', 'web', 'src');
    const forbidden = [
        'NEON_AUTH_BASE_URL',
        'NEON_AUTH_JWKS_URL',
        'DATABASE_URL',
        'BEGIN PRIVATE KEY',
        'BEGIN RSA PRIVATE KEY',
    ];

    for (const file of await sourceFiles(webSource)) {
        const contents = await readFile(file, 'utf8');
        for (const value of forbidden) {
            assert.equal(contents.includes(value), false, `${relative(webSource, file)} contains ${value}`);
        }
    }
});
