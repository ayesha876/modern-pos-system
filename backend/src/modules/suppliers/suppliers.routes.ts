import { Router } from 'express';
import * as suppliers from './suppliers.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { auditLog } from '../../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/', authorize('ADMIN', 'MANAGER'), suppliers.getSuppliers);
router.get('/export', authorize('ADMIN', 'MANAGER'), suppliers.exportSuppliers);
router.get('/:id', authorize('ADMIN', 'MANAGER'), suppliers.getSupplierById);
router.post('/', authorize('ADMIN', 'MANAGER'), auditLog('CREATE', 'Supplier'), suppliers.createSupplier);
router.put('/:id', authorize('ADMIN', 'MANAGER'), auditLog('UPDATE', 'Supplier'), suppliers.updateSupplier);
router.delete('/:id', authorize('ADMIN'), auditLog('DELETE', 'Supplier'), suppliers.deleteSupplier);

export default router;
