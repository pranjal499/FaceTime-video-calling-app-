import assert from 'node:assert/strict';
import test from 'node:test';
import { RoomManager } from '../src/managers/RoomManager.js';
import { MeetingServiceError } from '../src/modules/meetings/meeting.service.js';
import { registerSocketHandlers } from '../src/realtime/socket.handlers.js';
import type { RealtimeSocket } from '../src/realtime/socket.types.js';
import { MediaResourceManager } from '../src/realtime/media.resources.js';

const meetingId = '00000000-0000-4000-8000-000000000010';
const otherMeetingId = '00000000-0000-4000-8000-000000000011';

class FakeSocket implements RealtimeSocket {
    id = 'socket-1';
    data = { authUserId: 'user-1', transport: 'bearer' as const };
    handshake = { auth: {}, headers: {} };
    events = new Map<string, (...args: any[]) => void>();
    emitted: Array<{ event: string; args: any[] }> = [];
    disconnected = false;
    on(event: string, listener: (...args: any[]) => void) { this.events.set(event, listener); }
    emit(event: string, ...args: any[]) { this.emitted.push({ event, args }); return true; }
    join() {}
    leave() {}
    to() { return { emit: (event: string, ...args: any[]) => { this.emitted.push({ event, args }); return true; } }; }
    disconnect() { this.disconnected = true; }
    async trigger(event: string, ...args: any[]) { await this.events.get(event)?.(...args); }
}

function service() {
    return {
        joins: [] as string[],
        leaves: [] as string[],
        async joinMeeting(userId: string, id: string) { this.joins.push(`${userId}:${id}`); },
        async leaveMeeting(userId: string, id: string) { this.leaves.push(`${userId}:${id}`); },
    };
}

test('meeting:join uses verified socket identity and rejects forged identity payloads', async () => {
    const socket = new FakeSocket();
    const rooms = new RoomManager();
    const fakeService = service();
    registerSocketHandlers(socket, rooms, fakeService);
    const acks: unknown[] = [];

    await socket.trigger('meeting:join', { meetingId, userId: 'forged' }, (response: unknown) => acks.push(response));
    assert.deepEqual(acks[0], { ok: false, error: { code: 'INVALID_REALTIME_PAYLOAD', message: 'The meeting join payload is invalid.' } });
    assert.deepEqual(fakeService.joins, []);

    await socket.trigger('meeting:join', { meetingId }, (response: unknown) => acks.push(response));
    assert.deepEqual(fakeService.joins, [`user-1:${meetingId}`]);
    assert.equal(rooms.hasMember(meetingId, socket.id), true);
    assert.deepEqual(acks[1], { ok: true, data: { meetingId } });
});

test('meeting handlers enforce membership and map service authorization failures safely', async () => {
    const socket = new FakeSocket();
    const rooms = new RoomManager();
    const fakeService = service();
    fakeService.joinMeeting = async () => { throw new MeetingServiceError('MEETING_FORBIDDEN', 'Not allowed.', 403); };
    registerSocketHandlers(socket, rooms, fakeService);
    const acks: unknown[] = [];

    await socket.trigger('meeting:join', { meetingId }, (response: unknown) => acks.push(response));
    assert.deepEqual(acks[0], { ok: false, error: { code: 'MEETING_FORBIDDEN', message: 'Not allowed.' } });
    await socket.trigger('meeting:leave', { meetingId }, (response: unknown) => acks.push(response));
    assert.deepEqual(acks[1], { ok: false, error: { code: 'ROOM_MEMBERSHIP_REQUIRED', message: 'Join the meeting before leaving it.' } });
});

test('logout and disconnect remove temporary membership and persist leave best-effort', async () => {
    const socket = new FakeSocket();
    const rooms = new RoomManager();
    const fakeService = service();
    registerSocketHandlers(socket, rooms, fakeService);
    await socket.trigger('meeting:join', { meetingId });
    await socket.trigger('auth:logout', {}, () => undefined);
    assert.equal(socket.disconnected, true);
    assert.equal(rooms.hasMember(meetingId, socket.id), false);
    assert.deepEqual(fakeService.leaves, [`user-1:${meetingId}`]);
});

test('media events require membership, same-room resources, and correct transport direction', async () => {
    const socket = new FakeSocket();
    const rooms = new RoomManager();
    const media = new MediaResourceManager();
    registerSocketHandlers(socket, rooms, service(), media);
    const acks: unknown[] = [];

    await socket.trigger('media:create-transport', { meetingId, direction: 'send' }, (response: unknown) => acks.push(response));
    assert.deepEqual(acks[0], { ok: false, error: { code: 'ROOM_MEMBERSHIP_REQUIRED', message: 'Join the meeting before creating media resources.' } });

    await socket.trigger('meeting:join', { meetingId });
    await socket.trigger('media:create-transport', { meetingId, direction: 'receive' }, (response: any) => acks.push(response));
    const receiveTransportId = (acks[1] as any).data.transportId;
    await socket.trigger('media:produce', { meetingId, transportId: receiveTransportId, kind: 'audio' }, (response: unknown) => acks.push(response));
    assert.deepEqual(acks[2], { ok: false, error: { code: 'MEDIA_AUTHORIZATION_REQUIRED', message: 'An authorized send transport is required.' } });

    const sendTransport = media.createTransport({ id: 'send-test', meetingId, socketId: socket.id, authUserId: socket.data.authUserId, direction: 'send' });
    const producer = media.createProducer({ id: 'producer-test', transportId: sendTransport.id, meetingId, socketId: socket.id, authUserId: socket.data.authUserId, kind: 'video' });
    await socket.trigger('media:consume', { meetingId: otherMeetingId, transportId: receiveTransportId, producerId: producer.id }, (response: unknown) => acks.push(response));
    assert.deepEqual(acks[3], { ok: false, error: { code: 'MEDIA_AUTHORIZATION_REQUIRED', message: 'Authorized room membership and same-room media resources are required.' } });
});
