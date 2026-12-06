import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as controller from './stage-tests.controller';

export const stageTestsRouter = Router();

stageTestsRouter.get('/stages/:stageId/test', authenticate, controller.getStageTest);
stageTestsRouter.post('/stages/:stageId/test/attempts', authenticate, controller.startStageTestAttempt);
stageTestsRouter.patch('/stage-tests/attempts/:attemptId/draft', authenticate, controller.saveStageTestDraft);
stageTestsRouter.post('/stage-tests/attempts/:attemptId/submit', authenticate, controller.submitStageTestAttempt);
stageTestsRouter.get('/stage-tests/attempts/:attemptId', authenticate, controller.getAttemptResult);
