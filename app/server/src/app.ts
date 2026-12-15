import express, { type Application } from 'express'
import dotenv from 'dotenv';
import meetingRouter from './modules/meetings/meeting.routes.js'
import userRouter from './modules/user/user.routes.js'
import authRouter from './modules/auth/auth.routes.js'
import { createRateLimit, getRateLimitConfiguration } from './modules/security/rate-limit.js';

dotenv.config();

const app: Application = express();
const rateLimitConfiguration = getRateLimitConfiguration();

app.use('/api', createRateLimit(rateLimitConfiguration));

app.use((req, res, next) => {
    const allowedOrigin = process.env.FRONTEND_URL?.trim();
    const requestOrigin = req.headers.origin;

    if (allowedOrigin && requestOrigin === allowedOrigin) {
        res.header('Access-Control-Allow-Origin', allowedOrigin);
        res.header('Access-Control-Allow-Credentials', 'true');
        res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    }

    if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
    }

    next();
});

app.use(express.json());
app.use(express.urlencoded({extended: true}))

app.use('/api/meetings', meetingRouter);
app.use('/api/auth', authRouter);
app.use('/api/user', userRouter);

export default app;
