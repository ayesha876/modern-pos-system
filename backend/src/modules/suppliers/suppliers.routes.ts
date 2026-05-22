import { Router } from 'express';
import * as suppliers from './suppliers.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', suppliers.getSuppliers);
router.get('/:id', suppliers.getSupplierById);
router.post('/', authorize('ADMIN', 'MANAGER'), suppliers.createSupplier);
router.put('/:id', authorize('ADMIN', 'MANAGER'), suppliers.updateSupplier);
router.delete('/:id', authorize('ADMIN'), suppliers.deleteSupplier);

export default router;
