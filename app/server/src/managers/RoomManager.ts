export type RoomMember = {
    meetingId: string;
    socketId: string;
    authUserId: string;
    joinedAt: Date;
};

export class RoomManager {
    private readonly rooms = new Map<string, Map<string, RoomMember>>();

    addMember(meetingId: string, member: Omit<RoomMember, 'meetingId' | 'joinedAt'>) {
        const room = this.rooms.get(meetingId) ?? new Map<string, RoomMember>();
        const existing = room.get(member.socketId);

        room.set(member.socketId, {
            ...member,
            meetingId,
            joinedAt: existing?.joinedAt ?? new Date(),
        });
        this.rooms.set(meetingId, room);

        return room.get(member.socketId)!;
    }

    removeMember(meetingId: string, socketId: string) {
        const room = this.rooms.get(meetingId);
        const member = room?.get(socketId);

        if (!room || !member) {
            return null;
        }

        room.delete(socketId);

        if (room.size === 0) {
            this.rooms.delete(meetingId);
        }

        return member;
    }

    removeSocket(socketId: string) {
        const removed: RoomMember[] = [];

        for (const [meetingId, room] of this.rooms) {
            const member = room.get(socketId);

            if (!member) {
                continue;
            }

            room.delete(socketId);
            removed.push(member);

            if (room.size === 0) {
                this.rooms.delete(meetingId);
            }
        }

        return removed;
    }

    getMember(meetingId: string, socketId: string) {
        return this.rooms.get(meetingId)?.get(socketId) ?? null;
    }

    getMembers(meetingId: string) {
        return [...(this.rooms.get(meetingId)?.values() ?? [])];
    }

    hasMember(meetingId: string, socketId: string) {
        return this.rooms.get(meetingId)?.has(socketId) ?? false;
    }

    clear() {
        this.rooms.clear();
    }
}
