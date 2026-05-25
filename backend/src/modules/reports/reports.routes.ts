import { Router } from 'express';
import * as reports from './reports.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'MANAGER'));

// Range-based routes (frontend Reports page)
router.get('/sales/summary', reports.getSalesSummary);
router.get('/sales/chart', reports.getSalesChart);
router.get('/sales/payments', reports.getSalesPayments);
router.get('/products/top', reports.getTopProducts);
router.get('/inventory/summary', reports.getInventorySummary);
router.get('/customers/summary', reports.getCustomerSummary);

router.get('/sales', reports.getSalesReport);
router.get('/products', reports.getProductReport);
router.get('/inventory', reports.getInventoryReport);
router.get('/customers', reports.getCustomerReport);
router.get('/financial', reports.getFinancialReport);
router.get('/daily-closing', reports.getDailyClosing);
router.get('/export/sales/pdf', reports.exportSalesPDF);
router.get('/export/sales/excel', reports.exportSalesExcel);
router.get('/export/sales/csv', reports.exportSalesCSV);
router.get('/export/inventory/excel', reports.exportInventoryExcel);
router.get('/export/inventory/csv', reports.exportInventoryCSV);
router.get('/export/products/excel', reports.exportTopProductsExcel);

export default router;
