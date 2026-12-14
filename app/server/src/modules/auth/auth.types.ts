export type AuthTransport = 'bearer' | 'cookie';

export type AuthFailureCode =
    | 'AUTH_NOT_CONFIGURED'
    | 'AUTH_MISSING_CREDENTIAL'
    | 'AUTH_INVALID_CREDENTIAL';

export type AuthIdentity = {
    authUserId: string;
    sessionId?: string;
    claims: Record<string, unknown>;
    transport: AuthTransport;
};

export class AuthVerificationError extends Error {
    readonly code: AuthFailureCode;

    constructor(code: AuthFailureCode, message: string) {
        super(message);
        this.name = 'AuthVerificationError';
        this.code = code;
    }
}

export interface AuthProviderAdapter {
    verifyRequest(request: { headers: Record<string, string | string[] | undefined> }): Promise<AuthIdentity>;
}
