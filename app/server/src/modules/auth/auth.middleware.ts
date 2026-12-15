import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { neonAuthAdapter } from './auth.adapter.js';
import { AuthVerificationError, type AuthIdentity } from './auth.types.js';

declare global {
    namespace Express {
        interface Request {
            auth?: AuthIdentity;
        }
    }
}

function sendAuthError(res: Response, error: AuthVerificationError) {
    return res.status(401).json({
        error: {
            code: error.code,
            message: error.message,
        },
    });
}

export const requireAuth: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        req.auth = await neonAuthAdapter.verifyRequest({ headers: req.headers });
        next();
    } catch (error) {
        if (error instanceof AuthVerificationError) {
            sendAuthError(res, error);
            return;
        }

        sendAuthError(
            res,
            new AuthVerificationError(
                'AUTH_INVALID_CREDENTIAL',
                'The supplied authentication credential is invalid.',
            ),
        );
    }
};
