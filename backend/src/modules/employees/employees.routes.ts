import { Router } from 'express';
import * as employees from './employees.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { auditLog } from '../../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/', authorize('ADMIN', 'MANAGER'), employees.getEmployees);
router.get('/export', authorize('ADMIN', 'MANAGER'), employees.exportEmployees);
router.get('/:id', authorize('ADMIN', 'MANAGER'), employees.getEmployeeById);
router.post('/', authorize('ADMIN', 'MANAGER'), auditLog('CREATE', 'Employee'), employees.createEmployee);
router.put('/:id', authorize('ADMIN', 'MANAGER'), auditLog('UPDATE', 'Employee'), employees.updateEmployee);
router.delete('/:id', authorize('ADMIN', 'MANAGER'), auditLog('DELETE', 'Employee'), employees.deleteEmployee);
router.post('/:id/attendance', authorize('ADMIN', 'MANAGER'), employees.recordAttendance);
router.post('/:id/payroll', authorize('ADMIN'), employees.createPayroll);

export default router;
