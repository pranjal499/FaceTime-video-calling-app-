import client from '../../infrastructure/database/prisma.js';
import { MeetingStatus } from '../../generated/prisma/enums.js';

export class MeetingRepository {

    async create(data: {
        hostId: string,
        title?: string,
        scheduledAt?: Date
    }) {
        return client.$transaction(async (transaction) => {
            const meeting = await transaction.meeting.create({
                data: {
                    hostId: data.hostId,
                    title: data.title ?? null,
                    scheduledAt: data.scheduledAt ?? null,
                },
            });

            await transaction.meetingParticipant.create({
                data: {
                    meetingId: meeting.id,
                    userId: data.hostId,
                    role: 'HOST',
                    joinedAt: new Date(),
                },
            });

            return meeting;
        });
    }

    async findById(id: string) {
        return await client.meeting.findUnique({
            where: {
                id
            },
            include: {
                participants: {
                    select: {
                        userId: true,
                        role: true,
                        leftAt: true,
                    },
                },
            },
        });
    }

    async findForUser(userId: string, params: {
        page: number;
        limit: number;
        status?: 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED';
    }) {
        const { page, limit, status } = params;
        const where = {
            ...(status ? { status } : {}),
            OR: [
                { hostId: userId },
                { participants: { some: { userId } } },
            ],
        };

        const [meetings, total] = await client.$transaction([
            client.meeting.findMany({
                where,
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            client.meeting.count({ where }),
        ]);

        return {
            meetings,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }

    async findByHost(hostId: string) {
        return await client.meeting.findMany({
            where: {
                hostId
            },
            orderBy: {
                scheduledAt: 'asc'
            }
        })
    }

    async updateStatus(id: string, status: MeetingStatus) {
        return await client.meeting.update({
            where: {
                id
            },
            data: {
                status
            }
        })
    }

    async findMany(params: {
        page: number,
        limit: number,
        status?: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED"
    }) {
        const { page, limit, status } = params;
        const where = status ? { status } : {};
        const [meetings, total] = await client.$transaction([
            client.meeting.findMany({
                where,
                skip: (page - 1) * limit,
                take: limit,
                orderBy: {
                    createdAt: 'asc'
                }
            }),
            client.meeting.count({ where })
        ]);

        return {
            meetings,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }

    async update(id: string, data: {
        status: 'LIVE' | 'CANCELLED' | 'ENDED',
        startedAt?: Date,
        endedAt?: Date
    }) {
        return client.meeting.update({
            where: {
                id
            },
            data
        })
    }

    async join(meetingId: string, userId: string, role: 'HOST' | 'PARTICIPANT') {
        return client.meetingParticipant.upsert({
            where: { meetingId_userId: { meetingId, userId } },
            create: {
                meetingId,
                userId,
                role,
                joinedAt: new Date(),
            },
            update: {
                role,
                joinedAt: new Date(),
                leftAt: null,
            },
        });
    }

    async leave(meetingId: string, userId: string) {
        return client.meetingParticipant.updateMany({
            where: {
                meetingId,
                userId,
                role: 'PARTICIPANT',
                leftAt: null,
            },
            data: { leftAt: new Date() },
        });
    }
}
