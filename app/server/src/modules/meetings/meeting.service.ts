import { z } from 'zod';
import { MeetingRepository } from './meeting.repository.js';
import {
    canCancelMeeting,
    canEndMeeting,
    canJoinMeeting,
    canLeaveMeeting,
    canStartMeeting,
    canViewMeeting,
} from './meeting.policy.js';
import { getMaxMeetingParticipants } from './meeting.limits.js';

export class MeetingServiceError extends Error {
    readonly code: 'MEETING_NOT_FOUND' | 'MEETING_FORBIDDEN' | 'MEETING_NOT_JOINABLE' | 'INVALID_MEETING_STATE';
    readonly statusCode: 403 | 404 | 409;

    constructor(
        code: MeetingServiceError['code'],
        message: string,
        statusCode: MeetingServiceError['statusCode'],
    ) {
        super(message);
        this.name = 'MeetingServiceError';
        this.code = code;
        this.statusCode = statusCode;
    }
}

const meetingIdSchema = z.uuid();

export type MeetingRepositoryPort = Pick<MeetingRepository, 'create' | 'findById' | 'findForUser' | 'join' | 'leave' | 'update'>;

function assertMeetingId(meetingId: string) {
    if (!meetingIdSchema.safeParse(meetingId).success) {
        throw new MeetingServiceError('MEETING_NOT_FOUND', 'Meeting not found.', 404);
    }
}

export class MeetingService {
    constructor(private readonly repository: MeetingRepositoryPort) {}

    async createMeeting(userId: string, input: { title?: string; scheduledAt?: string }) {
        const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : undefined;

        if (scheduledAt && scheduledAt < new Date()) {
            throw new MeetingServiceError('INVALID_MEETING_STATE', 'A meeting cannot be scheduled in the past.', 409);
        }

        return this.repository.create({
            hostId: userId,
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(scheduledAt !== undefined ? { scheduledAt } : {}),
        });
    }

    async listMeetings(userId: string, params: {
        page: number;
        limit: number;
        status?: 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED';
    }) {
        return this.repository.findForUser(userId, params);
    }

    async getMeeting(userId: string, meetingId: string) {
        assertMeetingId(meetingId);
        const meeting = await this.repository.findById(meetingId);

        if (!meeting || !canViewMeeting(userId, meeting).allowed) {
            throw new MeetingServiceError('MEETING_NOT_FOUND', 'Meeting not found.', 404);
        }

        return meeting;
    }

    async joinMeeting(userId: string, meetingId: string) {
        assertMeetingId(meetingId);
        const meeting = await this.repository.findById(meetingId);

        if (!meeting) {
            throw new MeetingServiceError('MEETING_NOT_FOUND', 'Meeting not found.', 404);
        }

        if (!canJoinMeeting(userId, meeting).allowed) {
            throw new MeetingServiceError('MEETING_NOT_JOINABLE', 'This meeting is no longer joinable.', 409);
        }

        const role = meeting.hostId === userId ? 'HOST' : 'PARTICIPANT';
        const alreadyActive = meeting.participants.some((participant) => (
            participant.userId === userId && participant.leftAt === null
        ));

        if (!alreadyActive) {
            const activeParticipantCount = meeting.participants.filter((participant) => participant.leftAt === null).length;
            if (activeParticipantCount >= getMaxMeetingParticipants()) {
                throw new MeetingServiceError('MEETING_NOT_JOINABLE', 'This meeting has reached its participant limit.', 409);
            }
        }

        await this.repository.join(meetingId, userId, role);
        return this.repository.findById(meetingId);
    }

    async leaveMeeting(userId: string, meetingId: string) {
        assertMeetingId(meetingId);
        const meeting = await this.repository.findById(meetingId);

        if (!meeting) {
            throw new MeetingServiceError('MEETING_NOT_FOUND', 'Meeting not found.', 404);
        }

        if (!canLeaveMeeting(userId, meeting).allowed) {
            throw new MeetingServiceError('MEETING_FORBIDDEN', 'You cannot leave this meeting.', 403);
        }

        await this.repository.leave(meetingId, userId);
        return { meetingId, userId, left: true };
    }

    async startMeeting(userId: string, meetingId: string) {
        return this.changeLifecycle(userId, meetingId, 'start');
    }

    async endMeeting(userId: string, meetingId: string) {
        return this.changeLifecycle(userId, meetingId, 'end');
    }

    async cancelMeeting(userId: string, meetingId: string) {
        return this.changeLifecycle(userId, meetingId, 'cancel');
    }

    private async changeLifecycle(userId: string, meetingId: string, action: 'start' | 'end' | 'cancel') {
        assertMeetingId(meetingId);
        const meeting = await this.repository.findById(meetingId);

        if (!meeting) {
            throw new MeetingServiceError('MEETING_NOT_FOUND', 'Meeting not found.', 404);
        }

        const decision = action === 'start'
            ? canStartMeeting(userId, meeting)
            : action === 'end'
                ? canEndMeeting(userId, meeting)
                : canCancelMeeting(userId, meeting);

        if (!decision.allowed) {
            const hostOnly = decision.reason === 'host-only-action';
            throw new MeetingServiceError(
                hostOnly ? 'MEETING_FORBIDDEN' : 'INVALID_MEETING_STATE',
                hostOnly ? 'Only the meeting host can perform this action.' : 'The meeting is not in a valid state for this action.',
                hostOnly ? 403 : 409,
            );
        }

        if (action === 'start') {
            return this.repository.update(meetingId, { status: 'LIVE', startedAt: new Date() });
        }

        if (action === 'end') {
            return this.repository.update(meetingId, { status: 'ENDED', endedAt: new Date() });
        }

        return this.repository.update(meetingId, { status: 'CANCELLED' });
    }
}

export const meetingService = new MeetingService(new MeetingRepository());
