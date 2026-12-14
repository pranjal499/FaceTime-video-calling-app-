import type { Request, Response } from 'express';
import { createMeetingSchema, listMeetingsQuerySchema, meetingIdSchema } from './meeting.schema.js';
import { meetingService, MeetingServiceError } from './meeting.service.js';

function sendMeetingError(res: Response, error: unknown) {
    if (error instanceof MeetingServiceError) {
        return res.status(error.statusCode).json({
            error: { code: error.code, message: error.message },
        });
    }

    return res.status(500).json({
        error: {
            code: 'MEETING_SERVICE_ERROR',
            message: 'The meeting operation could not be completed.',
        },
    });
}

function callerId(req: Request) {
    return req.auth?.authUserId;
}

export const createMeeting = async (req: Request, res: Response) => {
    const userId = callerId(req);

    if (!userId) {
        return res.status(401).json({ error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required.' } });
    }

    const parsed = createMeetingSchema.safeParse(req.body);

    if (!parsed.success) {
        return res.status(422).json({
            error: { code: 'INVALID_MEETING_INPUT', message: 'Meeting data is invalid.', issues: parsed.error.issues },
        });
    }

    try {
        const meeting = await meetingService.createMeeting(userId, {
            ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
            ...(parsed.data.scheduledAt !== undefined ? { scheduledAt: parsed.data.scheduledAt } : {}),
        });
        return res.status(201).json({ data: meeting });
    } catch (error) {
        return sendMeetingError(res, error);
    }
};

export const listMeetings = async (req: Request, res: Response) => {
    const userId = callerId(req);

    if (!userId) {
        return res.status(401).json({ error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required.' } });
    }

    const parsed = listMeetingsQuerySchema.safeParse(req.query);

    if (!parsed.success) {
        return res.status(422).json({
            error: { code: 'INVALID_MEETING_QUERY', message: 'Meeting query is invalid.', issues: parsed.error.issues },
        });
    }

    try {
        const meetings = await meetingService.listMeetings(userId, {
            page: parsed.data.page,
            limit: parsed.data.limit,
            ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        });
        return res.status(200).json({ data: meetings });
    } catch (error) {
        return sendMeetingError(res, error);
    }
};

function getMeetingId(req: Request, res: Response) {
    const parsed = meetingIdSchema.safeParse(req.params);

    if (!parsed.success) {
        res.status(404).json({ error: { code: 'MEETING_NOT_FOUND', message: 'Meeting not found.' } });
        return null;
    }

    return parsed.data.meetingId;
}

export const getMeeting = async (req: Request, res: Response) => {
    const userId = callerId(req);
    const meetingId = getMeetingId(req, res);

    if (!userId || !meetingId) {
        return !userId ? res.status(401).json({ error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required.' } }) : undefined;
    }

    try {
        return res.status(200).json({ data: await meetingService.getMeeting(userId, meetingId) });
    } catch (error) {
        return sendMeetingError(res, error);
    }
};

export const joinMeeting = async (req: Request, res: Response) => {
    return runMeetingAction(req, res, (userId, meetingId) => meetingService.joinMeeting(userId, meetingId), 200);
};

export const leaveMeeting = async (req: Request, res: Response) => {
    return runMeetingAction(req, res, (userId, meetingId) => meetingService.leaveMeeting(userId, meetingId), 200);
};

export const startMeeting = async (req: Request, res: Response) => {
    return runMeetingAction(req, res, (userId, meetingId) => meetingService.startMeeting(userId, meetingId), 200);
};

export const endMeeting = async (req: Request, res: Response) => {
    return runMeetingAction(req, res, (userId, meetingId) => meetingService.endMeeting(userId, meetingId), 200);
};

export const cancelMeeting = async (req: Request, res: Response) => {
    return runMeetingAction(req, res, (userId, meetingId) => meetingService.cancelMeeting(userId, meetingId), 200);
};

async function runMeetingAction(
    req: Request,
    res: Response,
    action: (userId: string, meetingId: string) => Promise<unknown>,
    successStatus: 200,
) {
    const userId = callerId(req);
    const meetingId = getMeetingId(req, res);

    if (!userId || !meetingId) {
        return !userId ? res.status(401).json({ error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required.' } }) : undefined;
    }

    try {
        return res.status(successStatus).json({ data: await action(userId, meetingId) });
    } catch (error) {
        return sendMeetingError(res, error);
    }
}
