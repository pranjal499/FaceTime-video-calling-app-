import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import * as userController from './user.controller.js';

const userRouter: Router = Router();

userRouter.post('/sync', requireAuth, userController.syncCurrentUser);
userRouter.get('/me', requireAuth, userController.getCurrentUser);
userRouter.patch('/me', requireAuth, userController.updateCurrentUser);

export default userRouter;
