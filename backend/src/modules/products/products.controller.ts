import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { generateSKU, generateSlug, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { z } from 'zod';
import QRCode from 'qrcode';

const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  costPrice: z.number().min(0),
  sellingPrice: z.number().min(0),
  taxRate: z.number().min(0).max(100).default(0),
  discountRate: z.number().min(0).max(100).default(0),
  unit: z.string().default('pcs'),
  minStock: z.number().int().min(0).default(0),
  maxStock: z.number().int().optional(),
  expiryDate: z.string().optional(),
  batchNumber: z.string().optional(),
  tags: z.array(z.string()).default([]),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DISCONTINUED']).default('ACTIVE'),
  isTrackStock: z.boolean().default(true),
  weight: z.number().optional(),
});

export const getProducts = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search, categoryId, brandId, status, lowStock } = req.query;

  const where: Record<string, unknown> = {
    storeId: req.user!.storeId,
    ...(status && { status }),
    ...(categoryId && { categoryId }),
    ...(brandId && { brandId }),
    ...(search && buildSearchFilter(String(search), ['name', 'sku', 'barcode'])),
  };

  if (lowStock === 'true') {
    where.inventory = { some: { quantity: { lte: 10 } } };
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
      costPrice: data.costPrice,
      sellingPrice: data.sellingPrice,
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
  const product = await prisma.product.update({
    where: { id: req.params.id },
    data: {
      ...data,
      ...(data.tags !== undefined && { tags: data.tags as unknown as string }),
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
    } as Parameters<typeof prisma.product.update>[0]['data'],
    include: { category: true, brand: true },
  });

  return sendSuccess(res, product, 'Product updated');
};

export const deleteProduct = async (req: Request, res: Response) => {
  const exists = await prisma.product.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!exists) throw new AppError('Product not found', 404);

  await prisma.product.update({
    where: { id: req.params.id },
    data: { status: 'DISCONTINUED' },
  });

  return sendSuccess(res, null, 'Product deleted');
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

export const bulkImportProducts = async (req: Request, res: Response) => {
  if (!req.file) throw new AppError('CSV file required', 400);

  const csvParser = await import('csv-parser');
  const results: Record<string, unknown>[] = [];
  const Readable = (await import('stream')).Readable;

  await new Promise<void>((resolve, reject) => {
    const stream = Readable.from(req.file!.buffer.toString());
    stream.pipe(csvParser.default())
      .on('data', (row) => results.push(row))
      .on('end', resolve)
      .on('error', reject);
  });

  const created: unknown[] = [];
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < results.length; i++) {
    try {
      const row = results[i] as Record<string, string>;
      const sku = row.sku || generateSKU(row.name);
      const slug = generateSlug(row.name, String(i));

      const product = await prisma.product.create({
        data: {
          storeId: req.user!.storeId,
          name: row.name,
          sku,
          slug,
          barcode: row.barcode || null,
          costPrice: parseFloat(row.costPrice) || 0,
          sellingPrice: parseFloat(row.sellingPrice) || 0,
          taxRate: parseFloat(row.taxRate) || 0,
          unit: row.unit || 'pcs',
          minStock: parseInt(row.minStock) || 0,
        },
      });
      created.push(product.id);
    } catch (err: unknown) {
      errors.push({ row: i + 1, error: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  return sendSuccess(res, { created: created.length, errors }, 'Bulk import completed');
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
