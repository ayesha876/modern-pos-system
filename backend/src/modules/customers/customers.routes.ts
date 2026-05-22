import { Router } from 'express';
import * as customer from './customers.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', customer.getCustomers);
router.get('/:id', customer.getCustomerById);
router.post('/', customer.createCustomer);
router.put('/:id', customer.updateCustomer);
router.delete('/:id', authorize('ADMIN', 'MANAGER'), customer.deleteCustomer);
router.get('/:id/purchases', customer.getCustomerPurchaseHistory);
router.post('/:id/redeem-points', customer.redeemLoyaltyPoints);

export default router;
