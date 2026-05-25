import { Router } from 'express';
import * as sale from './sales.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { auditLog } from '../../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/', sale.getSales);
router.get('/held', sale.getHeldSales);
router.get('/:id', sale.getSaleById);
router.post('/', auditLog('CREATE', 'Sale'), sale.createSale);
router.post('/:id/void', authorize('ADMIN', 'MANAGER'), auditLog('DELETE', 'Sale'), sale.voidSale);
router.post('/:id/refund', authorize('ADMIN', 'MANAGER'), auditLog('UPDATE', 'Sale'), sale.refundSale);

export default router;
