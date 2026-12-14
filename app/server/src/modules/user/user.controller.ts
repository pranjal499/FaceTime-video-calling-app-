import type { Request, Response } from 'express';
import { profileUpdateSchema } from './user.schema.js';
import { userService } from './user.service.js';
import { UserServiceError } from './user.types.js';

function authUserId(req: Request) {
    return req.auth?.authUserId;
}

function sendServiceError(res: Response, error: unknown) {
    if (error instanceof UserServiceError) {
        return res.status(error.statusCode).json({
            error: { code: error.code, message: error.message },
        });
    }

    return res.status(500).json({
        error: {
            code: 'USER_SERVICE_ERROR',
            message: 'The application user operation could not be completed.',
        },
    });
}

export const syncCurrentUser = async (req: Request, res: Response) => {
    const id = authUserId(req);

    if (!id) {
        return res.status(401).json({
            error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required for this resource.' },
        });
    }

    try {
        const user = await userService.syncCurrentUser(id);
        return res.status(200).json({ data: user });
    } catch (error) {
        return sendServiceError(res, error);
    }
};

export const getCurrentUser = async (req: Request, res: Response) => {
    const id = authUserId(req);

    if (!id) {
        return res.status(401).json({
            error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required for this resource.' },
        });
    }

    try {
        const user = await userService.getCurrentUser(id);
        return res.status(200).json({ data: user });
    } catch (error) {
        return sendServiceError(res, error);
    }
};

export const updateCurrentUser = async (req: Request, res: Response) => {
    const id = authUserId(req);

    if (!id) {
        return res.status(401).json({
            error: { code: 'AUTH_MISSING_CONTEXT', message: 'Authentication is required for this resource.' },
        });
    }

    const parsed = profileUpdateSchema.safeParse(req.body);

    if (!parsed.success) {
        return res.status(422).json({
            error: {
                code: 'INVALID_PROFILE_INPUT',
                message: 'Profile data is invalid.',
                issues: parsed.error.issues,
            },
        });
    }

    try {
        const user = await userService.updateCurrentUser(id, parsed.data);
        return res.status(200).json({ data: user });
    } catch (error) {
        return sendServiceError(res, error);
    }
};
