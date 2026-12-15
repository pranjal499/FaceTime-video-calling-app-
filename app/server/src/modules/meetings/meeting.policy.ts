export type MeetingStatus = 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED';
export type ParticipantRole = 'HOST' | 'PARTICIPANT';

export type MeetingAccessResource = {
    id: string;
    hostId: string;
    status: MeetingStatus;
    participants: Array<{
        userId: string;
        role: ParticipantRole;
        leftAt: Date | null;
    }>;
};

export type AuthorizationDecision = {
    allowed: boolean;
    reason: string;
};

function isParticipant(userId: string, meeting: MeetingAccessResource) {
    return meeting.participants.some((participant) => (
        participant.userId === userId && participant.leftAt === null
    ));
}

export function canViewMeeting(userId: string, meeting: MeetingAccessResource): AuthorizationDecision {
    if (meeting.hostId === userId || isParticipant(userId, meeting)) {
        return { allowed: true, reason: 'caller-is-meeting-member' };
    }

    return { allowed: false, reason: 'caller-is-not-meeting-member' };
}

export function canJoinMeeting(_userId: string, meeting: MeetingAccessResource): AuthorizationDecision {
    if (meeting.status === 'SCHEDULED' || meeting.status === 'LIVE') {
        return { allowed: true, reason: 'meeting-is-joinable' };
    }

    return { allowed: false, reason: 'meeting-is-not-joinable' };
}

export function canStartMeeting(userId: string, meeting: MeetingAccessResource): AuthorizationDecision {
    if (meeting.hostId !== userId) {
        return { allowed: false, reason: 'host-only-action' };
    }

    if (meeting.status !== 'SCHEDULED') {
        return { allowed: false, reason: 'meeting-is-not-scheduled' };
    }

    return { allowed: true, reason: 'caller-is-host-and-meeting-is-scheduled' };
}

export function canEndMeeting(userId: string, meeting: MeetingAccessResource): AuthorizationDecision {
    if (meeting.hostId !== userId) {
        return { allowed: false, reason: 'host-only-action' };
    }

    if (meeting.status !== 'LIVE') {
        return { allowed: false, reason: 'meeting-is-not-live' };
    }

    return { allowed: true, reason: 'caller-is-host-and-meeting-is-live' };
}

export function canCancelMeeting(userId: string, meeting: MeetingAccessResource): AuthorizationDecision {
    if (meeting.hostId !== userId) {
        return { allowed: false, reason: 'host-only-action' };
    }

    if (meeting.status !== 'SCHEDULED' && meeting.status !== 'LIVE') {
        return { allowed: false, reason: 'meeting-cannot-be-cancelled' };
    }

    return { allowed: true, reason: 'caller-is-host-and-meeting-is-active' };
}

export function canLeaveMeeting(userId: string, meeting: MeetingAccessResource): AuthorizationDecision {
    const participant = meeting.participants.find((item) => item.userId === userId && item.leftAt === null);

    if (!participant) {
        return { allowed: false, reason: 'caller-is-not-an-active-participant' };
    }

    if (participant.role === 'HOST') {
        return { allowed: false, reason: 'host-must-end-or-cancel-meeting' };
    }

    return { allowed: true, reason: 'caller-is-active-participant' };
}
