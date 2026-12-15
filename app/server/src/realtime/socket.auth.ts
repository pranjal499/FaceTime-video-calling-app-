import type { Socket } from 'socket.io';
import { neonAuthAdapter } from '../modules/auth/auth.adapter.js';
import { AuthVerificationError } from '../modules/auth/auth.types.js';
import type { RealtimeSocket } from './socket.types.js';

export async function verifySocketHandshake(socket: RealtimeSocket) {
    const handshakeToken = socket.handshake.auth?.token ?? socket.handshake.auth?.accessToken;
    const authorization = typeof handshakeToken === 'string'
        ? `Bearer ${handshakeToken}`
        : socket.handshake.headers.authorization;

    return neonAuthAdapter.verifyRequest({
        headers: {
            ...(authorization !== undefined ? { authorization } : {}),
            ...(socket.handshake.headers.cookie !== undefined ? { cookie: socket.handshake.headers.cookie } : {}),
        },
    });
}

export function socketAuthMiddleware(socket: Socket, next: (error?: Error) => void) {
    void verifySocketHandshake(socket as unknown as RealtimeSocket)
        .then((identity) => {
            socket.data.authUserId = identity.authUserId;
            socket.data.sessionId = identity.sessionId;
            socket.data.authTransport = identity.transport;
            next();
        })
        .catch((error: unknown) => {
            const safeError = new Error('Socket authentication failed.');
            safeError.name = error instanceof AuthVerificationError ? error.code : 'AUTH_INVALID_CREDENTIAL';
            next(safeError);
        });
}
