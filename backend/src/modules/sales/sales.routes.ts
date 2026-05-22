import { Router } from 'express';
import * as sale from './sales.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', sale.getSales);
router.get('/held', sale.getHeldSales);
router.get('/:id', sale.getSaleById);
router.post('/', sale.createSale);
router.post('/:id/void', authorize('ADMIN', 'MANAGER'), sale.voidSale);
router.post('/:id/refund', authorize('ADMIN', 'MANAGER'), sale.refundSale);

export default router;
