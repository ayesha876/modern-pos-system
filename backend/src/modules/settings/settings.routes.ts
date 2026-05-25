import { Router } from 'express';
import * as settings from './settings.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// Public — no auth required (used by login page)
router.get('/public', settings.getPublicSettings);

router.use(authenticate);

router.get('/', settings.getSettings);
router.put('/', authorize('ADMIN'), settings.updateSettings);
router.get('/store', settings.getStore);
router.put('/store', authorize('ADMIN'), settings.updateStore);
router.get('/audit-logs', authorize('ADMIN'), settings.getAuditLogs);

export default router;
