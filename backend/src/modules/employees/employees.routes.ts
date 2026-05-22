import { Router } from 'express';
import * as employees from './employees.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', employees.getEmployees);
router.get('/:id', employees.getEmployeeById);
router.post('/', authorize('ADMIN', 'MANAGER'), employees.createEmployee);
router.post('/:id/attendance', authorize('ADMIN', 'MANAGER'), employees.recordAttendance);
router.post('/:id/payroll', authorize('ADMIN'), employees.createPayroll);

export default router;
