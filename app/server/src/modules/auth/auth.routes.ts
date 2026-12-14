import { Router } from 'express';
import { requireAuth } from './auth.middleware.js';

const authRouter: Router = Router();

authRouter.get('/me', requireAuth, (req, res) => {
    res.json({
        data: {
            authUserId: req.auth!.authUserId,
            sessionId: req.auth!.sessionId ?? null,
            transport: req.auth!.transport,
        },
    });
});

export default authRouter;
