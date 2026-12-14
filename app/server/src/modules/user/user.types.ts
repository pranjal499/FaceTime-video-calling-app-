export type PublicApplicationUser = {
    id: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
};

export class UserServiceError extends Error {
    readonly code: 'INVALID_AUTH_USER_ID' | 'USER_NOT_FOUND' | 'USERNAME_TAKEN';
    readonly statusCode: 404 | 409 | 422;

    constructor(
        code: UserServiceError['code'],
        message: string,
        statusCode: UserServiceError['statusCode'],
    ) {
        super(message);
        this.name = 'UserServiceError';
        this.code = code;
        this.statusCode = statusCode;
    }
}
