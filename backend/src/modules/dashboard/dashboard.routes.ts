import { Router } from 'express';
import { getDashboardStats } from './dashboard.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.get('/stats', authenticate, authorize('ADMIN', 'MANAGER'), getDashboardStats);
export default router;
