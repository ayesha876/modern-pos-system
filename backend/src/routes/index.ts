import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes';
import dashboardRoutes from '../modules/dashboard/dashboard.routes';
import productRoutes from '../modules/products/products.routes';
import inventoryRoutes from '../modules/inventory/inventory.routes';
import saleRoutes from '../modules/sales/sales.routes';
import customerRoutes from '../modules/customers/customers.routes';
import supplierRoutes from '../modules/suppliers/suppliers.routes';
import employeeRoutes from '../modules/employees/employees.routes';
import reportRoutes from '../modules/reports/reports.routes';
import settingsRoutes from '../modules/settings/settings.routes';
import notificationRoutes from '../modules/notifications/notifications.routes';
import userRoutes from '../modules/users/users.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/products', productRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/sales', saleRoutes);
router.use('/customers', customerRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/employees', employeeRoutes);
router.use('/reports', reportRoutes);
router.use('/settings', settingsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/users', userRoutes);

export default router;
