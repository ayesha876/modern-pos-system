import { Router } from 'express';
import * as users from './users.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'MANAGER'));

router.get('/', users.getUsers);
router.post('/', authorize('ADMIN'), users.createUser);
router.put('/:id/status', authorize('ADMIN'), users.updateUserStatus);
router.put('/:id/role', authorize('ADMIN'), users.updateUserRole);

export default router;
