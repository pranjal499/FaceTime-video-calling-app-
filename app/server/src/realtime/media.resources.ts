export type MediaTransport = {
    id: string;
    meetingId: string;
    socketId: string;
    authUserId: string;
    direction: 'send' | 'receive';
    createdAt: Date;
};

export type MediaProducer = {
    id: string;
    transportId: string;
    meetingId: string;
    socketId: string;
    authUserId: string;
    kind: 'audio' | 'video';
    createdAt: Date;
};

export type MediaConsumer = {
    id: string;
    producerId: string;
    transportId: string;
    meetingId: string;
    socketId: string;
    authUserId: string;
    createdAt: Date;
};

export class MediaResourceManager {
    private readonly transports = new Map<string, MediaTransport>();
    private readonly producers = new Map<string, MediaProducer>();
    private readonly consumers = new Map<string, MediaConsumer>();

    createTransport(input: Omit<MediaTransport, 'createdAt'>) {
        const resource = { ...input, createdAt: new Date() };
        this.transports.set(resource.id, resource);
        return resource;
    }

    getTransport(id: string) {
        return this.transports.get(id) ?? null;
    }

    createProducer(input: Omit<MediaProducer, 'createdAt'>) {
        const resource = { ...input, createdAt: new Date() };
        this.producers.set(resource.id, resource);
        return resource;
    }

    getProducer(id: string) {
        return this.producers.get(id) ?? null;
    }

    createConsumer(input: Omit<MediaConsumer, 'createdAt'>) {
        const resource = { ...input, createdAt: new Date() };
        this.consumers.set(resource.id, resource);
        return resource;
    }

    getConsumer(id: string) {
        return this.consumers.get(id) ?? null;
    }

    removeSocket(socketId: string) {
        return this.removeWhere((resource) => resource.socketId === socketId);
    }

    removeMeetingSocket(meetingId: string, socketId: string) {
        return this.removeWhere((resource) => resource.meetingId === meetingId && resource.socketId === socketId);
    }

    private removeWhere(matches: (resource: { meetingId: string; socketId: string }) => boolean) {
        const removed = {
            transports: [] as MediaTransport[],
            producers: [] as MediaProducer[],
            consumers: [] as MediaConsumer[],
        };

        for (const [id, transport] of this.transports) {
            if (matches(transport)) {
                this.transports.delete(id);
                removed.transports.push(transport);
            }
        }
        for (const [id, producer] of this.producers) {
            if (matches(producer) || removed.transports.some((item) => item.id === producer.transportId)) {
                this.producers.delete(id);
                removed.producers.push(producer);
            }
        }
        for (const [id, consumer] of this.consumers) {
            if (matches(consumer) || removed.producers.some((item) => item.id === consumer.producerId)) {
                this.consumers.delete(id);
                removed.consumers.push(consumer);
            }
        }

        return removed;
    }

    clear() {
        this.transports.clear();
        this.producers.clear();
        this.consumers.clear();
    }
}
