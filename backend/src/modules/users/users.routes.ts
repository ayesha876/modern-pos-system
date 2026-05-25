import { Router } from 'express';
import * as users from './users.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { auditLog } from '../../middleware/audit.middleware';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'MANAGER'));

router.get('/', users.getUsers);
router.post('/', authorize('ADMIN'), auditLog('CREATE', 'User'), users.createUser);
router.put('/:id/status', authorize('ADMIN'), auditLog('UPDATE', 'User'), users.updateUserStatus);
router.put('/:id/role', authorize('ADMIN'), auditLog('UPDATE', 'User'), users.updateUserRole);
router.put('/:id', authorize('ADMIN'), auditLog('UPDATE', 'User'), users.updateUser);
router.post('/:id/reset-password', authorize('ADMIN'), auditLog('UPDATE', 'User'), users.resetUserPassword);
router.delete('/:id', authorize('ADMIN'), auditLog('DELETE', 'User'), users.deleteUser);

export default router;
