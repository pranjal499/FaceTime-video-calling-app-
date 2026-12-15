import { RoomManager } from '../managers/RoomManager.js';
import { MeetingServiceError, meetingService } from '../modules/meetings/meeting.service.js';
import { MediaResourceManager } from './media.resources.js';
import {
    mediaConsumePayloadSchema,
    mediaProducePayloadSchema,
    mediaTransportPayloadSchema,
} from './media.schema.js';
import {
    emptyPayloadSchema,
    meetingSocketPayloadSchema,
    signalingPayloadSchema,
} from './socket.schema.js';
import type { RealtimeSocket } from './socket.types.js';
import { getRealtimeLimits } from './socket.limits.js';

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
    mediaManager = new MediaResourceManager(),
) {
    const mediaLimits = getRealtimeLimits();
    const cleanupSocket = async () => {
        mediaManager.removeSocket(socket.id);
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
            mediaManager.removeMeetingSocket(meetingId, socket.id);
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

    socket.on('media:create-transport', (payload: unknown, ack?: Ack) => {
        const parsed = mediaTransportPayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_MEDIA_PAYLOAD', 'The media transport payload is invalid.');
            return;
        }

        const { meetingId, direction } = parsed.data;
        if (!roomManager.hasMember(meetingId, socket.id)) {
            emitError(socket, ack, 'ROOM_MEMBERSHIP_REQUIRED', 'Join the meeting before creating media resources.');
            return;
        }

        const transport = mediaManager.createTransport({
            id: crypto.randomUUID(),
            meetingId,
            socketId: socket.id,
            authUserId: socket.data.authUserId,
            direction,
        }, mediaLimits.transportsPerSocket);
        if (!transport) {
            emitError(socket, ack, 'MEDIA_RESOURCE_LIMIT', 'This socket has reached its media transport limit.');
            return;
        }
        ack?.({ ok: true, data: { transportId: transport.id, direction } });
    });

    socket.on('media:produce', (payload: unknown, ack?: Ack) => {
        const parsed = mediaProducePayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_MEDIA_PAYLOAD', 'The media producer payload is invalid.');
            return;
        }

        const { meetingId, transportId, kind } = parsed.data;
        const transport = mediaManager.getTransport(transportId);
        if (!roomManager.hasMember(meetingId, socket.id) || !transport || transport.meetingId !== meetingId || transport.socketId !== socket.id || transport.direction !== 'send') {
            emitError(socket, ack, 'MEDIA_AUTHORIZATION_REQUIRED', 'An authorized send transport is required.');
            return;
        }

        const producer = mediaManager.createProducer({
            id: crypto.randomUUID(),
            transportId,
            meetingId,
            socketId: socket.id,
            authUserId: socket.data.authUserId,
            kind,
        }, mediaLimits.producersPerSocket);
        if (!producer) {
            emitError(socket, ack, 'MEDIA_RESOURCE_LIMIT', 'This socket has reached its media producer limit.');
            return;
        }
        socket.to(roomName(meetingId)).emit('media:producer-created', {
            meetingId,
            producerId: producer.id,
            kind,
            socketId: socket.id,
        });
        ack?.({ ok: true, data: { producerId: producer.id, kind } });
    });

    socket.on('media:consume', (payload: unknown, ack?: Ack) => {
        const parsed = mediaConsumePayloadSchema.safeParse(payload);
        if (!parsed.success) {
            emitError(socket, ack, 'INVALID_MEDIA_PAYLOAD', 'The media consumer payload is invalid.');
            return;
        }

        const { meetingId, transportId, producerId } = parsed.data;
        const transport = mediaManager.getTransport(transportId);
        const producer = mediaManager.getProducer(producerId);
        if (!roomManager.hasMember(meetingId, socket.id) || !transport || transport.meetingId !== meetingId || transport.socketId !== socket.id || transport.direction !== 'receive' || !producer || producer.meetingId !== meetingId) {
            emitError(socket, ack, 'MEDIA_AUTHORIZATION_REQUIRED', 'Authorized room membership and same-room media resources are required.');
            return;
        }

        const consumer = mediaManager.createConsumer({
            id: crypto.randomUUID(),
            producerId,
            transportId,
            meetingId,
            socketId: socket.id,
            authUserId: socket.data.authUserId,
        }, mediaLimits.consumersPerSocket);
        if (!consumer) {
            emitError(socket, ack, 'MEDIA_RESOURCE_LIMIT', 'This socket has reached its media consumer limit.');
            return;
        }
        ack?.({ ok: true, data: { consumerId: consumer.id, producerId } });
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
