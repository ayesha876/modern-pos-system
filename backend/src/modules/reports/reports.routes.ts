import { Router } from 'express';
import * as reports from './reports.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'MANAGER'));

router.get('/sales', reports.getSalesReport);
router.get('/products', reports.getProductReport);
router.get('/inventory', reports.getInventoryReport);
router.get('/customers', reports.getCustomerReport);
router.get('/financial', reports.getFinancialReport);
router.get('/daily-closing', reports.getDailyClosing);
router.get('/export/sales/pdf', reports.exportSalesPDF);
router.get('/export/sales/excel', reports.exportSalesExcel);
router.get('/export/inventory/excel', reports.exportInventoryExcel);

export default router;
