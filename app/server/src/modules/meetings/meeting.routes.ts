import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import * as meetingController from './meeting.controller.js';

const meetingRouter: Router = Router();

meetingRouter.post('/', requireAuth, meetingController.createMeeting);
meetingRouter.get('/', requireAuth, meetingController.listMeetings);
meetingRouter.get('/:meetingId', requireAuth, meetingController.getMeeting);
meetingRouter.post('/:meetingId/join', requireAuth, meetingController.joinMeeting);
meetingRouter.post('/:meetingId/leave', requireAuth, meetingController.leaveMeeting);
meetingRouter.post('/:meetingId/start', requireAuth, meetingController.startMeeting);
meetingRouter.post('/:meetingId/end', requireAuth, meetingController.endMeeting);
meetingRouter.post('/:meetingId/cancel', requireAuth, meetingController.cancelMeeting);

export default meetingRouter;
