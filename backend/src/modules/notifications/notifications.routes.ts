import { Router } from 'express';
import * as notifications from './notifications.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', notifications.getNotifications);
router.put('/read-all', notifications.markAllRead);
router.put('/:id/read', notifications.markOneRead);

export default router;
