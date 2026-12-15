import assert from 'node:assert/strict';
import test from 'node:test';
import { RoomManager } from '../src/managers/RoomManager.js';

const meetingId = '00000000-0000-4000-8000-000000000001';

test('RoomManager tracks, updates, and removes temporary socket memberships', () => {
    const rooms = new RoomManager();
    const first = rooms.addMember(meetingId, { socketId: 'socket-1', authUserId: 'user-1' });
    assert.equal(first.meetingId, meetingId);
    assert.equal(rooms.hasMember(meetingId, 'socket-1'), true);
    assert.equal(rooms.getMembers(meetingId).length, 1);

    rooms.addMember(meetingId, { socketId: 'socket-1', authUserId: 'user-1' });
    assert.equal(rooms.getMembers(meetingId).length, 1);
    rooms.addMember(meetingId, { socketId: 'socket-2', authUserId: 'user-2' });

    assert.equal(rooms.removeMember(meetingId, 'socket-1')?.socketId, 'socket-1');
    assert.equal(rooms.removeMember(meetingId, 'socket-1'), null);
    assert.equal(rooms.removeSocket('socket-2').length, 1);
    assert.equal(rooms.getMembers(meetingId).length, 0);
});

test('RoomManager removes one socket from every meeting and clear is idempotent', () => {
    const rooms = new RoomManager();
    rooms.addMember(meetingId, { socketId: 'socket-1', authUserId: 'user-1' });
    rooms.addMember('00000000-0000-4000-8000-000000000002', { socketId: 'socket-1', authUserId: 'user-1' });
    assert.equal(rooms.removeSocket('socket-1').length, 2);
    rooms.clear();
    assert.deepEqual(rooms.removeSocket('missing'), []);
});
