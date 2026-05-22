import { Router } from 'express';
import * as inv from './inventory.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', inv.getInventory);
router.post('/adjust', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), inv.adjustStock);
router.get('/movements', inv.getStockMovements);
router.get('/warehouses', inv.getWarehouses);
router.post('/warehouses', authorize('ADMIN', 'MANAGER'), inv.createWarehouse);
router.post('/transfers', authorize('ADMIN', 'MANAGER'), inv.createTransfer);
router.get('/purchase-orders', inv.getPurchaseOrders);
router.post('/purchase-orders', authorize('ADMIN', 'MANAGER'), inv.createPurchaseOrder);
router.post('/purchase-orders/:id/receive', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), inv.receivePurchaseOrder);

export default router;
