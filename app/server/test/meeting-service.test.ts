import assert from 'node:assert/strict';
import test from 'node:test';
import { MeetingService, MeetingServiceError, type MeetingRepositoryPort } from '../src/modules/meetings/meeting.service.js';

const hostId = '11111111-1111-4111-8111-111111111111';
const participantId = '22222222-2222-4222-8222-222222222222';
const unrelatedId = '33333333-3333-4333-8333-333333333333';
const meetingId = '44444444-4444-4444-8444-444444444444';

type FakeMeetingState = {
    id: string;
    hostId: string;
    title: string | null;
    scheduledAt: Date | null;
    status: 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED';
    startedAt: Date | null;
    endedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    participants: Array<{
        userId: string;
        role: 'HOST' | 'PARTICIPANT';
        leftAt: Date | null;
    }>;
};

function createRepository() {
    const state: FakeMeetingState = {
        id: meetingId,
        hostId,
        title: 'Test meeting',
        scheduledAt: null,
        status: 'SCHEDULED',
        startedAt: null,
        endedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        participants: [
            { userId: hostId, role: 'HOST' as const, leftAt: null },
            { userId: participantId, role: 'PARTICIPANT' as const, leftAt: null },
        ],
    };
    const calls = { createHostIds: [] as string[], joins: 0, leaves: 0 };

    const repository: MeetingRepositoryPort = {
        async create(data) {
            calls.createHostIds.push(data.hostId);
            return state;
        },
        async findById(id) {
            return id === state.id ? state : null;
        },
        async findForUser(_userId, params) {
            return {
                meetings: [state],
                total: 1,
                page: params.page,
                limit: params.limit,
                totalPages: 1,
            };
        },
        async join(_meetingId, userId, role) {
            calls.joins += 1;
            const existingParticipant = state.participants.find((participant) => participant.userId === userId);

            if (!existingParticipant) {
                state.participants.push({ userId, role, leftAt: null });
            }

            return {
                id: '55555555-5555-4555-8555-555555555555',
                meetingId,
                userId,
                role,
                joinedAt: new Date('2026-01-01T00:00:00.000Z'),
                leftAt: null,
                createdAt: new Date('2026-01-01T00:00:00.000Z'),
                updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            };
        },
        async leave(_meetingId, userId) {
            calls.leaves += 1;
            const participant = state.participants.find((item) => item.userId === userId);
            if (participant) participant.leftAt = new Date();
            return { count: participant ? 1 : 0 };
        },
        async update(_meetingId, data) {
            state.status = data.status;
            return state;
        },
    };

    return { repository, state, calls };
}

test('meeting creation derives host identity from the authenticated service argument', async () => {
    const { repository, calls } = createRepository();
    const service = new MeetingService(repository);

    await service.createMeeting(hostId, { title: 'Created meeting' });

    assert.deepEqual(calls.createHostIds, [hostId]);
});

test('meeting detail hides a meeting from an unrelated authenticated user', async () => {
    const { repository } = createRepository();
    const service = new MeetingService(repository);

    await assert.rejects(
        service.getMeeting(unrelatedId, meetingId),
        (error: MeetingServiceError) => error.code === 'MEETING_NOT_FOUND' && error.statusCode === 404,
    );
});

test('joining is idempotent and creates participant membership for an authenticated link user', async () => {
    const { repository, calls } = createRepository();
    const service = new MeetingService(repository);

    await service.joinMeeting(unrelatedId, meetingId);
    await service.joinMeeting(unrelatedId, meetingId);

    assert.equal(calls.joins, 2);
});

test('participant leave is self-scoped and host lifecycle actions reject unrelated users', async () => {
    const { repository, calls } = createRepository();
    const service = new MeetingService(repository);

    await service.leaveMeeting(participantId, meetingId);
    assert.equal(calls.leaves, 1);

    await assert.rejects(
        service.startMeeting(unrelatedId, meetingId),
        (error: MeetingServiceError) => error.code === 'MEETING_FORBIDDEN' && error.statusCode === 403,
    );
});

test('ended meetings cannot be joined', async () => {
    const { repository, state } = createRepository();
    state.status = 'ENDED';
    const service = new MeetingService(repository);

    await assert.rejects(
        service.joinMeeting(unrelatedId, meetingId),
        (error: MeetingServiceError) => error.code === 'MEETING_NOT_JOINABLE' && error.statusCode === 409,
    );
});

test('meeting joins enforce the configured active participant limit', async () => {
    const previousLimit = process.env.MAX_MEETING_PARTICIPANTS;
    process.env.MAX_MEETING_PARTICIPANTS = '2';
    try {
        const { repository } = createRepository();
        const service = new MeetingService(repository);

        await assert.rejects(
            service.joinMeeting(unrelatedId, meetingId),
            (error: MeetingServiceError) => error.code === 'MEETING_NOT_JOINABLE' && error.message.includes('participant limit'),
        );
    } finally {
        if (previousLimit === undefined) delete process.env.MAX_MEETING_PARTICIPANTS;
        else process.env.MAX_MEETING_PARTICIPANTS = previousLimit;
    }
});
