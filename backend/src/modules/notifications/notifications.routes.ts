import { Router } from 'express';
import * as notifications from './notifications.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', notifications.getNotifications);

// Static paths must be registered before /:id to avoid param capture
router.put('/read-all', notifications.markAllRead);
router.delete('/clear-all', notifications.clearAll);

router.put('/:id/read', notifications.markOneRead);
router.delete('/:id', notifications.deleteOne);

export default router;
