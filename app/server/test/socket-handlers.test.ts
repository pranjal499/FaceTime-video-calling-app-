import assert from 'node:assert/strict';
import test from 'node:test';
import { RoomManager } from '../src/managers/RoomManager.js';
import { MeetingServiceError } from '../src/modules/meetings/meeting.service.js';
import { registerSocketHandlers } from '../src/realtime/socket.handlers.js';
import type { RealtimeSocket } from '../src/realtime/socket.types.js';

const meetingId = '00000000-0000-4000-8000-000000000010';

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
