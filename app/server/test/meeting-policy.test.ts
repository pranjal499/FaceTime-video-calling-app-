import assert from 'node:assert/strict';
import test from 'node:test';
import {
    canCancelMeeting,
    canEndMeeting,
    canJoinMeeting,
    canLeaveMeeting,
    canStartMeeting,
    canViewMeeting,
    type MeetingAccessResource,
} from '../src/modules/meetings/meeting.policy.js';

const hostId = '11111111-1111-4111-8111-111111111111';
const participantId = '22222222-2222-4222-8222-222222222222';
const unrelatedId = '33333333-3333-4333-8333-333333333333';

function meeting(status: MeetingAccessResource['status'] = 'SCHEDULED'): MeetingAccessResource {
    return {
        id: '44444444-4444-4444-8444-444444444444',
        hostId,
        status,
        participants: [
            { userId: hostId, role: 'HOST', leftAt: null },
            { userId: participantId, role: 'PARTICIPANT', leftAt: null },
        ],
    };
}

test('view access is limited to the host and active participants', () => {
    assert.equal(canViewMeeting(hostId, meeting()).allowed, true);
    assert.equal(canViewMeeting(participantId, meeting()).allowed, true);
    assert.equal(canViewMeeting(unrelatedId, meeting()).allowed, false);
});

test('authenticated link access allows joining only scheduled or live meetings', () => {
    assert.equal(canJoinMeeting(unrelatedId, meeting('SCHEDULED')).allowed, true);
    assert.equal(canJoinMeeting(unrelatedId, meeting('LIVE')).allowed, true);
    assert.equal(canJoinMeeting(unrelatedId, meeting('ENDED')).allowed, false);
    assert.equal(canJoinMeeting(unrelatedId, meeting('CANCELLED')).allowed, false);
});

test('lifecycle actions are host-only and state-aware', () => {
    assert.equal(canStartMeeting(hostId, meeting('SCHEDULED')).allowed, true);
    assert.equal(canStartMeeting(participantId, meeting('SCHEDULED')).allowed, false);
    assert.equal(canEndMeeting(hostId, meeting('LIVE')).allowed, true);
    assert.equal(canEndMeeting(hostId, meeting('SCHEDULED')).allowed, false);
    assert.equal(canCancelMeeting(hostId, meeting('SCHEDULED')).allowed, true);
    assert.equal(canCancelMeeting(participantId, meeting('SCHEDULED')).allowed, false);
});

test('only an active non-host participant may leave', () => {
    assert.equal(canLeaveMeeting(participantId, meeting()).allowed, true);
    assert.equal(canLeaveMeeting(hostId, meeting()).allowed, false);
    assert.equal(canLeaveMeeting(unrelatedId, meeting()).allowed, false);
});
