const defaultSocketWindowMs = 60_000;
const defaultSocketConnections = 20;
const defaultTransportsPerSocket = 4;
const defaultProducersPerSocket = 4;
const defaultConsumersPerSocket = 16;
const connectionBuckets = new Map<string, { startedAt: number; count: number }>();

function positiveInteger(value: string | undefined, fallback: number) {
    const parsed = Number(value ?? fallback);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getRealtimeLimits() {
    return {
        connectionWindowMs: positiveInteger(process.env.SOCKET_RATE_WINDOW_MS, defaultSocketWindowMs),
        connectionsPerWindow: positiveInteger(process.env.SOCKET_RATE_MAX_CONNECTIONS, defaultSocketConnections),
        transportsPerSocket: positiveInteger(process.env.MAX_MEDIA_TRANSPORTS_PER_SOCKET, defaultTransportsPerSocket),
        producersPerSocket: positiveInteger(process.env.MAX_MEDIA_PRODUCERS_PER_SOCKET, defaultProducersPerSocket),
        consumersPerSocket: positiveInteger(process.env.MAX_MEDIA_CONSUMERS_PER_SOCKET, defaultConsumersPerSocket),
    };
}

export function socketConnectionRateLimit(socket: { handshake: { address?: string } }, next: (error?: Error) => void) {
    const limits = getRealtimeLimits();
    const key = socket.handshake.address ?? 'unknown';
    const now = Date.now();
    const current = connectionBuckets.get(key);
    const bucket = !current || now - current.startedAt >= limits.connectionWindowMs
        ? { startedAt: now, count: 0 }
        : current;

    bucket.count += 1;
    connectionBuckets.set(key, bucket);

    if (bucket.count > limits.connectionsPerWindow) {
        const error = new Error('Too many realtime connections. Please try again later.');
        error.name = 'RATE_LIMITED';
        next(error);
        return;
    }

    next();
}
