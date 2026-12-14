import express, { type Application } from 'express'
import dotenv from 'dotenv';
import meetingRouter from './modules/meetings/meeting.routes.js'
import userRouter from './modules/user/user.routes.js'
import authRouter from './modules/auth/auth.routes.js'

dotenv.config();

const app: Application = express();

app.use(express.json());
app.use(express.urlencoded({extended: true}))

app.use('/user', userRouter);
app.use('/meeting', meetingRouter);
app.use('/api/auth', authRouter);

export default app;
