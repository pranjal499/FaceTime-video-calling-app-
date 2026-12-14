import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { AuthVerificationError, type AuthIdentity, type AuthProviderAdapter } from './auth.types.js';

type AuthConfiguration = {
    baseUrl: string;
    jwksUrl: string;
};

let cachedJwks: { url: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;

function getAuthConfiguration(): AuthConfiguration {
    const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim();
    const jwksUrl = process.env.NEON_AUTH_JWKS_URL?.trim();

    if (!baseUrl || !jwksUrl) {
        throw new AuthVerificationError(
            'AUTH_NOT_CONFIGURED',
            'Authentication is not configured on the server.',
        );
    }

    try {
        new URL(baseUrl);
        new URL(jwksUrl);
    } catch {
        throw new AuthVerificationError(
            'AUTH_NOT_CONFIGURED',
            'Authentication configuration is invalid on the server.',
        );
    }

    return { baseUrl: baseUrl.replace(/\/$/, ''), jwksUrl };
}

function getJwks(jwksUrl: string) {
    if (!cachedJwks || cachedJwks.url !== jwksUrl) {
        cachedJwks = { url: jwksUrl, keys: createRemoteJWKSet(new URL(jwksUrl)) };
    }

    return cachedJwks.keys;
}

function getBearerToken(authorization: string | string[] | undefined) {
    if (Array.isArray(authorization)) {
        return undefined;
    }

    if (!authorization) {
        return undefined;
    }

    const [scheme, token, ...extraParts] = authorization.trim().split(/\s+/);

    if (scheme?.toLowerCase() !== 'bearer' || !token || extraParts.length > 0) {
        throw new AuthVerificationError(
            'AUTH_INVALID_CREDENTIAL',
            'The supplied authentication credential is invalid.',
        );
    }

    return token;
}

function getSessionId(claims: JWTPayload) {
    const sessionId = claims.sid ?? claims.sessionId;
    return typeof sessionId === 'string' ? sessionId : undefined;
}

function toClaims(payload: JWTPayload) {
    return Object.fromEntries(
        Object.entries(payload).filter(([, value]) => (
            typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
        )),
    );
}

async function verifyBearerToken(token: string): Promise<AuthIdentity> {
    const { baseUrl, jwksUrl } = getAuthConfiguration();
    const issuer = new URL(baseUrl).origin;

    try {
        const { payload } = await jwtVerify(token, getJwks(jwksUrl), { issuer });

        if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
            throw new AuthVerificationError(
                'AUTH_INVALID_CREDENTIAL',
                'The supplied authentication credential is invalid.',
            );
        }

        const sessionId = getSessionId(payload);

        if (sessionId) {
            return {
                authUserId: payload.sub,
                sessionId,
                claims: toClaims(payload),
                transport: 'bearer',
            };
        }

        return {
            authUserId: payload.sub,
            claims: toClaims(payload),
            transport: 'bearer',
        };
    } catch (error) {
        if (error instanceof AuthVerificationError) {
            throw error;
        }

        throw new AuthVerificationError(
            'AUTH_INVALID_CREDENTIAL',
            'The supplied authentication credential is invalid.',
        );
    }
}

async function verifyCookieSession(cookie: string): Promise<AuthIdentity> {
    const { baseUrl } = getAuthConfiguration();

    try {
        const response = await fetch(`${baseUrl}/get-session`, {
            headers: { cookie },
        });

        if (!response.ok) {
            throw new Error('Session lookup failed.');
        }

        const body = await response.json() as {
            session?: { id?: unknown } | null;
            user?: { id?: unknown } | null;
        };

        if (typeof body.user?.id !== 'string' || body.user.id.length === 0) {
            throw new Error('Session identity is missing.');
        }

        return {
            authUserId: body.user.id,
            claims: {},
            transport: 'cookie',
            ...(typeof body.session?.id === 'string' ? { sessionId: body.session.id } : {}),
        };
    } catch {
        throw new AuthVerificationError(
            'AUTH_INVALID_CREDENTIAL',
            'The supplied authentication credential is invalid.',
        );
    }
}

export const neonAuthAdapter: AuthProviderAdapter = {
    async verifyRequest(request) {
        const authorization = request.headers.authorization;
        const bearerToken = getBearerToken(authorization);

        if (bearerToken) {
            return verifyBearerToken(bearerToken);
        }

        const cookie = request.headers.cookie;

        if (Array.isArray(cookie)) {
            throw new AuthVerificationError(
                'AUTH_INVALID_CREDENTIAL',
                'The supplied authentication credential is invalid.',
            );
        }

        if (cookie) {
            return verifyCookieSession(cookie);
        }

        if (authorization) {
            throw new AuthVerificationError(
                'AUTH_INVALID_CREDENTIAL',
                'The supplied authentication credential is invalid.',
            );
        }

        throw new AuthVerificationError(
            'AUTH_MISSING_CREDENTIAL',
            'Authentication is required for this resource.',
        );
    },
};
