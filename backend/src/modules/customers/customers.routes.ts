import { Router } from 'express';
import multer from 'multer';
import * as customer from './customers.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { auditLog } from '../../middleware/audit.middleware';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
router.use(authenticate);

router.get('/export', authorize('ADMIN', 'MANAGER'), customer.exportCustomers);
router.post('/bulk-import', authorize('ADMIN', 'MANAGER'), upload.single('file'), customer.bulkImportCustomers);
router.get('/', customer.getCustomers);
router.get('/:id', customer.getCustomerById);
router.post('/', auditLog('CREATE', 'Customer'), customer.createCustomer);
router.put('/:id', authorize('ADMIN', 'MANAGER'), auditLog('UPDATE', 'Customer'), customer.updateCustomer);
router.delete('/:id', authorize('ADMIN'), auditLog('DELETE', 'Customer'), customer.deleteCustomer);
router.get('/:id/purchases', customer.getCustomerPurchaseHistory);
router.get('/:id/sales', customer.getCustomerPurchaseHistory);
router.get('/:id/loyalty-history', customer.getLoyaltyHistory);
router.post('/:id/redeem-points', customer.redeemLoyaltyPoints);

export default router;
