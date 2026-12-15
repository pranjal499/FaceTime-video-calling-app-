import type { RequestHandler } from 'express';

type RateLimitOptions = {
    windowMs: number;
    maxRequests: number;
    keyGenerator?: (request: { ip: string | undefined; headers: Record<string, unknown> }) => string;
};

type Bucket = { startedAt: number; count: number };

const defaultKey = (request: { ip: string | undefined }) => request.ip ?? 'unknown';

export function createRateLimit(options: RateLimitOptions): RequestHandler {
    const buckets = new Map<string, Bucket>();
    const keyGenerator = options.keyGenerator ?? defaultKey;

    return (req, res, next) => {
        const key = keyGenerator({ ip: req.ip, headers: req.headers as Record<string, unknown> });
        const now = Date.now();
        const current = buckets.get(key);
        const bucket = !current || now - current.startedAt >= options.windowMs
            ? { startedAt: now, count: 0 }
            : current;

        bucket.count += 1;
        buckets.set(key, bucket);

        if (bucket.count > options.maxRequests) {
            res.setHeader('Retry-After', Math.ceil((options.windowMs - (now - bucket.startedAt)) / 1000));
            res.status(429).json({
                error: {
                    code: 'RATE_LIMITED',
                    message: 'Too many requests. Please try again later.',
                },
            });
            return;
        }

        next();
    };
}

export function getRateLimitConfiguration() {
    const windowMs = Number(process.env.SECURITY_RATE_WINDOW_MS ?? 60_000);
    const maxRequests = Number(process.env.SECURITY_RATE_MAX_REQUESTS ?? 120);

    return {
        windowMs: Number.isInteger(windowMs) && windowMs > 0 ? windowMs : 60_000,
        maxRequests: Number.isInteger(maxRequests) && maxRequests >= 1 ? maxRequests : 120,
    };
}
