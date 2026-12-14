import type { MeetingStatus, ParticipantRole } from '../../generated/prisma/enums.js';

export type MeetingAccessData = {
    id: string;
    hostId: string;
    status: MeetingStatus;
    participants: Array<{
        userId: string;
        role: ParticipantRole;
        leftAt: Date | null;
    }>;
};
