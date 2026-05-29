import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { generateSKU, generateSlug, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { z } from 'zod';
import QRCode from 'qrcode';
import ExcelJS from 'exceljs';

const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  costPrice: z.number({ coerce: true }).min(0).optional(),
  sellingPrice: z.number({ coerce: true }).min(0).optional(),
  taxRate: z.number({ coerce: true }).min(0).max(100).default(0),
  discountRate: z.number({ coerce: true }).min(0).max(100).default(0),
  unit: z.string().default('pcs'),
  minStock: z.number({ coerce: true }).int().min(0).default(0),
  maxStock: z.number({ coerce: true }).int().optional(),
  expiryDate: z.string().optional(),
  batchNumber: z.string().optional(),
  tags: z.array(z.string()).default([]),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DISCONTINUED', 'ARCHIVED']).default('ACTIVE'),
  isTrackStock: z.boolean().default(true),
  weight: z.number({ coerce: true }).optional(),
});

export const getProducts = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search, categoryId, brandId, status, lowStock, showArchived } = req.query;

  const where: Record<string, unknown> = { storeId: req.user!.storeId };
  if (status) {
    where.status = status;
  } else if (showArchived !== 'true') {
    where.status = { notIn: ['ARCHIVED'] };
  }
  if (categoryId) where.categoryId = categoryId;
  if (brandId) where.brandId = brandId;
  if (search) Object.assign(where, buildSearchFilter(String(search), ['name', 'sku', 'barcode']));

  // BUG-08: use per-product minStock threshold, not hardcoded 10
  if (lowStock === 'true') {
    const lowStockIds = await prisma.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT p.id FROM products p
      JOIN inventory i ON i.product_id = p.id
      WHERE p.store_id = ${req.user!.storeId}
      AND i.quantity <= p.min_stock
    `;
    where.id = { in: lowStockIds.map((r) => r.id) };
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        inventory: { select: { quantity: true, warehouseId: true } },
        _count: { select: { variants: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return paginate(res, products, total, page, limit);
};

export const getProductById = async (req: Request, res: Response) => {
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
    include: {
      category: true,
      brand: true,
      variants: true,
      inventory: { include: { warehouse: { select: { id: true, name: true } } } },
    },
  });
  if (!product) throw new AppError('Product not found', 404);
  return sendSuccess(res, product);
};

export const getProductByBarcode = async (req: Request, res: Response) => {
  const { barcode } = req.params;
  const product = await prisma.product.findFirst({
    where: {
      storeId: req.user!.storeId,
      OR: [{ barcode }, { variants: { some: { barcode } } }],
    },
    include: {
      category: { select: { id: true, name: true } },
      inventory: { select: { quantity: true } },
      variants: { where: { barcode } },
    },
  });
  if (!product) throw new AppError('Product not found', 404);
  return sendSuccess(res, product);
};

export const createProduct = async (req: Request, res: Response) => {
  const data = productSchema.parse(req.body);

  // BUG-10: enforce barcode uniqueness within store
  if (data.barcode) {
    const barcodeExists = await prisma.product.findFirst({
      where: { storeId: req.user!.storeId, barcode: data.barcode },
    });
    if (barcodeExists) throw new AppError('A product with this barcode already exists', 409);
  }

  const sku = data.sku || generateSKU(data.name);
  const baseSlug = generateSlug(data.name);

  const slugExists = await prisma.product.findFirst({
    where: { storeId: req.user!.storeId, slug: baseSlug },
  });
  const slug = slugExists ? `${baseSlug}-${Date.now()}` : baseSlug;

  const product = await prisma.product.create({
    data: {
      ...data,
      sku,
      slug,
      storeId: req.user!.storeId,
      costPrice: data.costPrice ?? 0,
      sellingPrice: data.sellingPrice ?? 0,
      tags: data.tags as unknown as string,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
    } as Parameters<typeof prisma.product.create>[0]['data'],
    include: { category: true, brand: true },
  });

  return sendCreated(res, product, 'Product created');
};

export const updateProduct = async (req: Request, res: Response) => {
  const exists = await prisma.product.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!exists) throw new AppError('Product not found', 404);

  const data = productSchema.partial().parse(req.body);

  // BUG-10: enforce barcode uniqueness on update (exclude self)
  if (data.barcode) {
    const barcodeExists = await prisma.product.findFirst({
      where: { storeId: req.user!.storeId, barcode: data.barcode, id: { not: req.params.id } },
    });
    if (barcodeExists) throw new AppError('A product with this barcode already exists', 409);
  }

  // Treat empty strings from optional select/text fields as null so FK columns don't receive ""
  const categoryId = data.categoryId === '' ? null : data.categoryId;
  const brandId = data.brandId === '' ? null : data.brandId;
  const barcode = data.barcode === '' ? null : data.barcode;
  const batchNumber = data.batchNumber === '' ? null : data.batchNumber;

  const product = await prisma.product.update({
    where: { id: req.params.id },
    data: {
      ...data,
      categoryId,
      brandId,
      barcode,
      batchNumber,
      ...(data.tags !== undefined && { tags: data.tags as unknown as string }),
      // Only update expiryDate if it was explicitly included in the request body
      ...(data.expiryDate !== undefined && {
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      }),
    } as Parameters<typeof prisma.product.update>[0]['data'],
    include: { category: true, brand: true },
  });

  return sendSuccess(res, product, 'Product updated');
};

export const deleteProduct = async (req: Request, res: Response) => {
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
    include: { variants: { select: { id: true } } },
  });
  if (!product) throw new AppError('Product not found', 404);

  const variantIds = product.variants.map((v) => v.id);

  await prisma.$transaction(async (tx) => {
    // Null out product references in sale items.
    // Snapshot fields (productName, sku, unitPrice, etc.) are preserved on the row
    // so receipts and reports remain correct after deletion.
    await tx.saleItem.updateMany({
      where: { productId: req.params.id },
      data: { productId: null, variantId: null },
    });
    // Also null out any sale items that reference variants of this product directly
    // (handles cases where productId was already null but variantId still points here)
    if (variantIds.length > 0) {
      await tx.saleItem.updateMany({
        where: { variantId: { in: variantIds } },
        data: { variantId: null },
      });
    }
    await tx.inventory.deleteMany({ where: { productId: req.params.id } });
    await tx.stockMovement.deleteMany({ where: { productId: req.params.id } });
    await tx.purchaseOrderItem.deleteMany({ where: { productId: req.params.id } });
    await tx.product.delete({ where: { id: req.params.id } });
  });

  return sendSuccess(res, null, `${product.name} has been permanently deleted.`);
};

export const archiveProduct = async (req: Request, res: Response) => {
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!product) throw new AppError('Product not found', 404);

  await prisma.product.update({ where: { id: req.params.id }, data: { status: 'ARCHIVED' } });
  return sendSuccess(res, null, `${product.name} has been archived.`);
};

export const unarchiveProduct = async (req: Request, res: Response) => {
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!product) throw new AppError('Product not found', 404);

  await prisma.product.update({ where: { id: req.params.id }, data: { status: 'ACTIVE' } });
  return sendSuccess(res, null, `${product.name} has been restored to active.`);
};

export const generateBarcode = async (req: Request, res: Response) => {
  const { value } = req.query;
  if (!value) throw new AppError('Barcode value required', 400);
  const safe = String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><text x="10" y="50" font-size="14">${safe}</text></svg>`;
  res.set('Content-Type', 'image/svg+xml');
  res.send(svg);
};

export const generateQRCode = async (req: Request, res: Response) => {
  const { value } = req.query;
  if (!value) throw new AppError('QR value required', 400);

  const qr = await QRCode.toBuffer(String(value), { type: 'png', width: 200 });
  res.set('Content-Type', 'image/png');
  res.send(qr);
};

// ─── field lookup: case-insensitive, handles spaces/underscores ──────────────
const getF = (row: Record<string, string>, ...keys: string[]): string => {
  for (const k of keys) {
    const norm = k.toLowerCase().replace(/[\s_-]/g, '');
    const found = Object.entries(row).find(
      ([col]) => col.toLowerCase().replace(/[\s_-]/g, '') === norm
    );
    if (found && found[1] !== undefined && found[1] !== '') return String(found[1]).trim();
  }
  return '';
};

export const bulkImportProducts = async (req: Request, res: Response) => {
  const results: Record<string, string>[] = [];

  if (!req.file) {
    // Accept pre-parsed JSON array from client-side import
    const body = req.body;
    if (!Array.isArray(body) || body.length === 0) throw new AppError('File or JSON array required', 400);
    results.push(...body);
  } else {
    const ext = req.file.originalname?.split('.').pop()?.toLowerCase();

    if (ext === 'json') {
      try {
        const parsed = JSON.parse(req.file.buffer.toString('utf8'));
        results.push(...(Array.isArray(parsed) ? parsed : [parsed]));
      } catch {
        throw new AppError('Invalid JSON file', 400);
      }
    } else if (ext === 'xlsx' || ext === 'xls') {
      const wb = new ExcelJS.Workbook();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await wb.xlsx.load(req.file.buffer as any);
      const ws = wb.worksheets[0];
      if (!ws) throw new AppError('No worksheet found in Excel file', 400);
      const headers: string[] = [];
      ws.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          row.eachCell((cell, col) => { headers[col - 1] = String(cell.value ?? '').trim(); });
        } else {
          const obj: Record<string, string> = {};
          row.eachCell((cell, col) => {
            const h = headers[col - 1];
            if (h) obj[h] = String(cell.value ?? '').trim();
          });
          if (Object.keys(obj).length > 0) results.push(obj);
        }
      });
    } else {
      const csvParser = await import('csv-parser');
      const Readable = (await import('stream')).Readable;
      await new Promise<void>((resolve, reject) => {
        const stream = Readable.from(req.file!.buffer.toString());
        stream.pipe(csvParser.default())
          .on('data', (row) => results.push(row))
          .on('end', resolve)
          .on('error', reject);
      });
    }
  }

  const created: unknown[] = [];
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < results.length; i++) {
    try {
      const row = results[i];
      const name = getF(row, 'Name', 'name', 'product name', 'product');
      if (!name) { errors.push({ row: i + 2, error: 'Name is required' }); continue; }

      const sellingPriceRaw = getF(row, 'Selling Price', 'sellingPrice', 'selling_price', 'price');
      const sellingPrice = parseFloat(sellingPriceRaw) || 0;
      const sku = getF(row, 'SKU', 'sku') || generateSKU(name);
      const slug = generateSlug(name, String(i));

      const product = await prisma.product.create({
        data: {
          storeId: req.user!.storeId,
          name,
          sku,
          slug,
          barcode: getF(row, 'Barcode', 'barcode') || null,
          costPrice: parseFloat(getF(row, 'Cost Price', 'costPrice', 'cost_price')) || 0,
          sellingPrice,
          taxRate: parseFloat(getF(row, 'Tax Rate', 'taxRate', 'tax_rate')) || 0,
          unit: getF(row, 'Unit', 'unit') || 'pcs',
          minStock: parseInt(getF(row, 'Min Stock', 'minStock', 'min_stock')) || 0,
        },
      });
      created.push(product.id);
    } catch (err: unknown) {
      errors.push({ row: i + 2, error: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  return sendSuccess(res, { imported: created.length, failed: errors.length, errors: errors.slice(0, 20) },
    `Import complete. ${created.length} imported, ${errors.length} failed.`);
};

export const exportProducts = async (req: Request, res: Response) => {
  const format = String(req.query.format || 'excel').toLowerCase();

  const products = await prisma.product.findMany({
    where: { storeId: req.user!.storeId },
    include: {
      category: { select: { name: true } },
      brand: { select: { name: true } },
      inventory: { select: { quantity: true } },
    },
    orderBy: { name: 'asc' },
  });

  const rows = products.map((p) => ({
    Name: p.name,
    SKU: p.sku,
    Barcode: p.barcode ?? '',
    Category: p.category?.name ?? '',
    Brand: p.brand?.name ?? '',
    'Cost Price': Number(p.costPrice),
    'Selling Price': Number(p.sellingPrice),
    'Tax Rate': Number(p.taxRate),
    Unit: p.unit,
    'Min Stock': p.minStock,
    Stock: p.inventory.reduce((s, i) => s + i.quantity, 0),
    Status: p.status,
  }));

  if (format === 'csv') {
    const headers = Object.keys(rows[0] ?? {});
    const csv = [
      headers.join(','),
      ...rows.map((r) =>
        headers.map((h) => {
          const v = String((r as Record<string, unknown>)[h] ?? '').replace(/"/g, '""');
          return v.includes(',') || v.includes('"') || v.includes('\n') ? `"${v}"` : v;
        }).join(',')
      ),
    ].join('\n');
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="products.csv"' });
    return res.send('﻿' + csv);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'POS System';
  const ws = wb.addWorksheet('Products');
  ws.columns = [
    { header: 'Name', key: 'Name', width: 30 },
    { header: 'SKU', key: 'SKU', width: 20 },
    { header: 'Barcode', key: 'Barcode', width: 20 },
    { header: 'Category', key: 'Category', width: 20 },
    { header: 'Brand', key: 'Brand', width: 18 },
    { header: 'Cost Price', key: 'Cost Price', width: 14 },
    { header: 'Selling Price', key: 'Selling Price', width: 14 },
    { header: 'Tax Rate', key: 'Tax Rate', width: 12 },
    { header: 'Unit', key: 'Unit', width: 10 },
    { header: 'Min Stock', key: 'Min Stock', width: 12 },
    { header: 'Stock', key: 'Stock', width: 10 },
    { header: 'Status', key: 'Status', width: 12 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
  rows.forEach((r) => ws.addRow(r));

  const buffer = await wb.xlsx.writeBuffer();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="products.xlsx"',
  });
  return res.send(buffer);
};

// ─── Categories ───────────────────────────────────────────────────────────────

export const getCategories = async (req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    include: { children: true, _count: { select: { products: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  return sendSuccess(res, categories);
};

export const createCategory = async (req: Request, res: Response) => {
  const schema = z.object({
    name: z.string(),
    description: z.string().optional(),
    parentId: z.string().optional(),
    sortOrder: z.number().optional(),
  });
  const data = schema.parse(req.body);
  const slug = generateSlug(data.name, String(Date.now()));
  const category = await prisma.category.create({ data: { ...data, slug } });
  return sendCreated(res, category);
};

export const updateCategory = async (req: Request, res: Response) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    parentId: z.string().nullable().optional(),
    sortOrder: z.number().int().optional(),
    isActive: z.boolean().optional(),
  });
  const data = schema.parse(req.body);
  const category = await prisma.category.update({
    where: { id: req.params.id },
    data,
  });
  return sendSuccess(res, category);
};

export const deleteCategory = async (req: Request, res: Response) => {
  await prisma.category.update({ where: { id: req.params.id }, data: { isActive: false } });
  return sendSuccess(res, null, 'Category deleted');
};

// ─── Brands ───────────────────────────────────────────────────────────────────

export const getBrands = async (_req: Request, res: Response) => {
  const brands = await prisma.brand.findMany({
    where: { isActive: true },
    include: { _count: { select: { products: true } } },
    orderBy: { name: 'asc' },
  });
  return sendSuccess(res, brands);
};

export const createBrand = async (req: Request, res: Response) => {
  const schema = z.object({ name: z.string(), description: z.string().optional() });
  const data = schema.parse(req.body);
  const brand = await prisma.brand.create({ data: { ...data, slug: generateSlug(data.name) } });
  return sendCreated(res, brand);
};
