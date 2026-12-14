import { generateKeyPair, exportJWK, SignJWT } from 'jose';

export const authBaseUrl = 'https://auth.example.test/auth';
export const authJwksUrl = `${authBaseUrl}/jwks`;

export async function createTestToken(options: { subject?: string; expiresAt?: string } = {}) {
    const { publicKey, privateKey } = await generateKeyPair('EdDSA');
    const jwk = await exportJWK(publicKey);
    const keyId = `test-key-${Date.now()}-${Math.random()}`;

    return {
        token: await new SignJWT({ sid: 'test-session-id' })
            .setProtectedHeader({ alg: 'EdDSA', kid: keyId })
            .setIssuer(new URL(authBaseUrl).origin)
            .setSubject(options.subject ?? '00000000-0000-0000-0000-000000000001')
            .setIssuedAt()
            .setExpirationTime(options.expiresAt ?? '5m')
            .sign(privateKey),
        jwks: {
            keys: [{ ...jwk, alg: 'EdDSA', kid: keyId, use: 'sig' }],
        },
    };
}

export function setAuthEnvironment() {
    process.env.NEON_AUTH_BASE_URL = authBaseUrl;
    process.env.NEON_AUTH_JWKS_URL = authJwksUrl;
}

export function clearAuthEnvironment() {
    delete process.env.NEON_AUTH_BASE_URL;
    delete process.env.NEON_AUTH_JWKS_URL;
}

export function mockJwksFetch(jwks: unknown) {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => new Response(JSON.stringify(jwks), {
        status: 200,
        headers: { 'content-type': 'application/json' },
    });

    return () => {
        globalThis.fetch = originalFetch;
    };
}
