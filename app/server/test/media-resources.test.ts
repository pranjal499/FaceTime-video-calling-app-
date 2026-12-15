import assert from 'node:assert/strict';
import test from 'node:test';
import { MediaResourceManager } from '../src/realtime/media.resources.js';

test('media resources are removed transitively when a socket disconnects', () => {
    const manager = new MediaResourceManager();
    manager.createTransport({ id: 'send-1', meetingId: 'meeting-1', socketId: 'socket-1', authUserId: 'user-1', direction: 'send' });
    manager.createTransport({ id: 'receive-1', meetingId: 'meeting-1', socketId: 'socket-2', authUserId: 'user-2', direction: 'receive' });
    manager.createProducer({ id: 'producer-1', transportId: 'send-1', meetingId: 'meeting-1', socketId: 'socket-1', authUserId: 'user-1', kind: 'video' });
    manager.createConsumer({ id: 'consumer-1', producerId: 'producer-1', transportId: 'receive-1', meetingId: 'meeting-1', socketId: 'socket-2', authUserId: 'user-2' });

    const removed = manager.removeSocket('socket-1');
    assert.equal(removed.transports.length, 1);
    assert.equal(removed.producers.length, 1);
    assert.equal(manager.getProducer('producer-1'), null);
    assert.equal(manager.getTransport('receive-1')?.id, 'receive-1');
    assert.equal(manager.getConsumer('consumer-1'), null);
});

test('media resources can be cleaned for one meeting without affecting another', () => {
    const manager = new MediaResourceManager();
    manager.createTransport({ id: 'meeting-a-transport', meetingId: 'meeting-a', socketId: 'socket-1', authUserId: 'user-1', direction: 'send' });
    manager.createTransport({ id: 'meeting-b-transport', meetingId: 'meeting-b', socketId: 'socket-1', authUserId: 'user-1', direction: 'send' });

    manager.removeMeetingSocket('meeting-a', 'socket-1');
    assert.equal(manager.getTransport('meeting-a-transport'), null);
    assert.equal(manager.getTransport('meeting-b-transport')?.id, 'meeting-b-transport');
});

test('media resources enforce per-socket resource limits', () => {
    const manager = new MediaResourceManager();
    const input = { meetingId: 'meeting-a', socketId: 'socket-1', authUserId: 'user-1', direction: 'send' as const };
    assert.ok(manager.createTransport({ id: 'transport-1', ...input }, 1));
    assert.equal(manager.createTransport({ id: 'transport-2', ...input }, 1), null);
});
