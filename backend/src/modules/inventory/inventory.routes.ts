import { Router } from 'express';
import * as inv from './inventory.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/', inv.getInventory);
router.post('/adjust', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), inv.adjustStock);
// API-05: restrict stock movements to staff with inventory access
router.get('/movements', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), inv.getStockMovements);
router.get('/warehouses', inv.getWarehouses);
router.post('/warehouses', authorize('ADMIN', 'MANAGER'), inv.createWarehouse);
router.post('/transfers', authorize('ADMIN', 'MANAGER'), inv.createTransfer);
// API-04: restrict purchase orders — contains supplier pricing
router.get('/purchase-orders', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), inv.getPurchaseOrders);
router.post('/purchase-orders', authorize('ADMIN', 'MANAGER'), inv.createPurchaseOrder);
router.post('/purchase-orders/:id/receive', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), inv.receivePurchaseOrder);

export default router;
