import { Router } from 'express';
import multer from 'multer';
import * as product from './products.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { auditLog } from '../../middleware/audit.middleware';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);

// Products
router.get('/', product.getProducts);
router.get('/export', authorize('ADMIN', 'MANAGER'), auditLog('EXPORT', 'Product'), product.exportProducts);
router.get('/barcode/:barcode', product.getProductByBarcode);
router.get('/barcode-image', product.generateBarcode);
router.get('/qrcode', product.generateQRCode);
router.get('/:id', product.getProductById);
router.post('/', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), auditLog('CREATE', 'Product'), product.createProduct);
router.put('/:id', authorize('ADMIN', 'MANAGER', 'INVENTORY_STAFF'), auditLog('UPDATE', 'Product'), product.updateProduct);
router.delete('/:id', authorize('ADMIN', 'MANAGER'), auditLog('DELETE', 'Product'), product.deleteProduct);
router.patch('/:id/archive', authorize('ADMIN', 'MANAGER'), auditLog('ARCHIVE', 'Product'), product.archiveProduct);
router.patch('/:id/unarchive', authorize('ADMIN', 'MANAGER'), auditLog('UNARCHIVE', 'Product'), product.unarchiveProduct);
router.post('/bulk-import', authorize('ADMIN', 'MANAGER'), upload.single('file'), auditLog('IMPORT', 'Product'), product.bulkImportProducts);

// Categories
router.get('/categories/all', product.getCategories);
router.post('/categories', authorize('ADMIN', 'MANAGER'), product.createCategory);
router.put('/categories/:id', authorize('ADMIN', 'MANAGER'), product.updateCategory);
router.delete('/categories/:id', authorize('ADMIN'), product.deleteCategory);

// Brands
router.get('/brands/all', product.getBrands);
router.post('/brands', authorize('ADMIN', 'MANAGER'), product.createBrand);

export default router;
