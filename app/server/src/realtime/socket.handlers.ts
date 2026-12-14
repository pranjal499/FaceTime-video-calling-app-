import { RoomManager } from '../managers/RoomManager.js';
import { MeetingServiceError, meetingService } from '../modules/meetings/meeting.service.js';
import {
    emptyPayloadSchema,
    meetingSocketPayloadSchema,
    signalingPayloadSchema,
} from './socket.schema.js';
import type { RealtimeSocket } from './socket.types.js';

type RealtimeMeetingService = Pick<typeof meetingService, 'joinMeeting' | 'leaveMeeting'>;
type Ack = (response: unknown) => void;

const roomName = (meetingId: string) => `meeting:${meetingId}`;

function errorResponse(code: string, message: string) {
    return { ok: false, error: { code, message } };
}

function safeServiceError(error: unknown) {
    if (error instanceof MeetingServiceError) {
        return { code: error.code, message: error.message };
    }

    return {
        code: 'REALTIME_AUTHORIZATION_FAILED',
        message: 'The realtime operation was not authorized.',
    };
}

function emitError(socket: RealtimeSocket, ack: Ack | undefined, code: string, message: string) {
    const response = errorResponse(code, message);
    socket.emit('meeting:error', response.error);
    ack?.(response);
}

export function registerSocketHandlers(
    socket: RealtimeSocket,
    roomManager: RoomManager,
    service: RealtimeMeetingService = meetingService,
) {
    const cleanupSocket = async () => {
        const memberships = roomManager.removeSocket(socket.id);

        await Promise.all(memberships.map(async (membership) => {
            try {
                await service.leaveMeeting(membership.authUserId, membership.meetingId);
            } catch {
                // Disconnect cleanup is best-effort and remains idempotent.
            }
            socket.to(roomName(membership.meetingId)).emit('meeting:participant-left', {
                meetingId: membership.meetingId,
                socketId: socket.id,
            });
        }));
    };

    socket.on('meeting:join', async (payload: unknown, ack?: Ack) => {
        const parsed = meetingSocketPayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_REALTIME_PAYLOAD', 'The meeting join payload is invalid.');
            return;
        }

        const { meetingId } = parsed.data;
        try {
            await service.joinMeeting(socket.data.authUserId, meetingId);
            roomManager.addMember(meetingId, {
                socketId: socket.id,
                authUserId: socket.data.authUserId,
            });
            await socket.join(roomName(meetingId));
            socket.to(roomName(meetingId)).emit('meeting:participant-joined', {
                meetingId,
                socketId: socket.id,
            });
            socket.emit('meeting:joined', { meetingId });
            ack?.({ ok: true, data: { meetingId } });
        } catch (error) {
            const safeError = safeServiceError(error);
            emitError(socket, ack, safeError.code, safeError.message);
        }
    });

    socket.on('meeting:leave', async (payload: unknown, ack?: Ack) => {
        const parsed = meetingSocketPayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_REALTIME_PAYLOAD', 'The meeting leave payload is invalid.');
            return;
        }

        const { meetingId } = parsed.data;
        if (!roomManager.hasMember(meetingId, socket.id)) {
            emitError(socket, ack, 'ROOM_MEMBERSHIP_REQUIRED', 'Join the meeting before leaving it.');
            return;
        }

        try {
            await service.leaveMeeting(socket.data.authUserId, meetingId);
            roomManager.removeMember(meetingId, socket.id);
            await socket.leave(roomName(meetingId));
            socket.to(roomName(meetingId)).emit('meeting:participant-left', {
                meetingId,
                socketId: socket.id,
            });
            ack?.({ ok: true, data: { meetingId } });
        } catch (error) {
            const safeError = safeServiceError(error);
            emitError(socket, ack, safeError.code, safeError.message);
        }
    });

    socket.on('meeting:heartbeat', (payload: unknown, ack?: Ack) => {
        const parsed = meetingSocketPayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_REALTIME_PAYLOAD', 'The heartbeat payload is invalid.');
            return;
        }
        if (!roomManager.hasMember(parsed.data.meetingId, socket.id)) {
            emitError(socket, ack, 'ROOM_MEMBERSHIP_REQUIRED', 'Join the meeting before sending a heartbeat.');
            return;
        }
        ack?.({ ok: true, data: { meetingId: parsed.data.meetingId, at: new Date().toISOString() } });
    });

    socket.on('meeting:signal', (payload: unknown, ack?: Ack) => {
        const parsed = signalingPayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_REALTIME_PAYLOAD', 'The signaling payload is invalid.');
            return;
        }
        if (!roomManager.hasMember(parsed.data.meetingId, socket.id)) {
            emitError(socket, ack, 'ROOM_MEMBERSHIP_REQUIRED', 'Join the meeting before sending signaling data.');
            return;
        }
        socket.to(roomName(parsed.data.meetingId)).emit('meeting:signal', {
            ...parsed.data,
            fromSocketId: socket.id,
        });
        ack?.({ ok: true });
    });

    socket.on('auth:logout', async (payload: unknown, ack?: Ack) => {
        const parsed = emptyPayloadSchema.safeParse(payload ?? {});
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_REALTIME_PAYLOAD', 'The logout payload is invalid.');
            return;
        }
        await cleanupSocket();
        ack?.({ ok: true });
        socket.disconnect(true);
    });

    socket.on('disconnect', () => {
        void cleanupSocket();
    });
}
