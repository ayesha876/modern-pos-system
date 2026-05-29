import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { parsePaginationParams } from '../../utils/helpers';
import { z } from 'zod';

export const getInventory = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search, warehouseId, lowStock } = req.query;

  const where: Record<string, unknown> = {
    storeId: req.user!.storeId,
    ...(warehouseId && { warehouseId }),
    ...(search && {
      product: {
        OR: [
          { name: { contains: String(search) } },
          { sku: { contains: String(search) } },
          { barcode: { contains: String(search) } },
        ],
      },
    }),
    // lowStock handled separately via raw SQL (cross-field comparison: quantity <= product.minStock)
  };

  // For lowStock filter: use raw SQL to compare inventory.quantity <= products.min_stock
  if (lowStock === 'true') {
    const lowStockRows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT i.id FROM inventory i
      JOIN products p ON i.product_id = p.id
      WHERE i.store_id = ${req.user!.storeId}
      AND i.quantity <= p.min_stock
    `;
    where.id = { in: lowStockRows.map((r) => r.id) };
  }

  const [items, total] = await Promise.all([
    prisma.inventory.findMany({
      where,
      skip,
      take: limit,
      include: {
        product: {
          select: { id: true, name: true, sku: true, barcode: true, minStock: true, imageUrls: true },
        },
        warehouse: { select: { id: true, name: true } },
      },
      orderBy: { product: { name: 'asc' } },
    }),
    prisma.inventory.count({ where }),
  ]);

  return paginate(res, items, total, page, limit);
};

export const adjustStock = async (req: Request, res: Response) => {
  const schema = z.object({
    productId: z.string(),
    variantId: z.string().optional(),
    warehouseId: z.string(),
    type: z.enum(['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT', 'DAMAGE', 'EXPIRED']),
    quantity: z.number({ coerce: true }).int().positive(),
    costPrice: z.number({ coerce: true }).optional(),
    reference: z.string().optional(),
    notes: z.string().optional(),
  });
  const data = schema.parse(req.body);

  const product = await prisma.product.findFirst({
    where: { id: data.productId, storeId: req.user!.storeId },
  });
  if (!product) throw new AppError('Product not found', 404);

  const warehouse = await prisma.warehouse.findFirst({
    where: { id: data.warehouseId, storeId: req.user!.storeId },
  });
  if (!warehouse) throw new AppError('Warehouse not found', 404);

  const inv = await prisma.inventory.upsert({
    where: {
      productId_variantId_warehouseId: {
        productId: data.productId,
        variantId: data.variantId ?? '',
        warehouseId: data.warehouseId,
      },
    },
    update: {},
    create: {
      storeId: req.user!.storeId,
      productId: data.productId,
      variantId: data.variantId,
      warehouseId: data.warehouseId,
      quantity: 0,
    },
  });

  const isAddition = ['STOCK_IN', 'ADJUSTMENT'].includes(data.type) && data.type !== 'STOCK_OUT';
  const delta = isAddition ? data.quantity : -data.quantity;
  const newQty = Math.max(0, inv.quantity + delta);

  const [updated] = await prisma.$transaction([
    prisma.inventory.update({ where: { id: inv.id }, data: { quantity: newQty } }),
    prisma.stockMovement.create({
      data: {
        storeId: req.user!.storeId,
        productId: data.productId,
        variantId: data.variantId,
        warehouseId: data.warehouseId,
        type: data.type,
        quantity: delta,
        balanceQty: newQty,
        costPrice: data.costPrice,
        reference: data.reference,
        notes: data.notes,
        createdBy: req.user!.id,
      },
    }),
  ]);

  return sendSuccess(res, updated, 'Stock adjusted');
};

export const getStockMovements = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { productId, type, dateFrom, dateTo } = req.query;

  const where: Record<string, unknown> = {
    storeId: req.user!.storeId,
    ...(productId && { productId }),
    ...(type && { type }),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom && { gte: new Date(String(dateFrom)) }),
            ...(dateTo && { lte: new Date(String(dateTo)) }),
          },
        }
      : {}),
  };

  const [movements, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        product: { select: { name: true, sku: true } },
        warehouse: { select: { name: true } },
      },
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return paginate(res, movements, total, page, limit);
};

export const getWarehouses = async (req: Request, res: Response) => {
  const warehouses = await prisma.warehouse.findMany({
    where: { storeId: req.user!.storeId, isActive: true },
    orderBy: { name: 'asc' },
  });
  return sendSuccess(res, warehouses);
};

export const createWarehouse = async (req: Request, res: Response) => {
  const schema = z.object({
    name: z.string(),
    code: z.string(),
    address: z.string().optional(),
    isDefault: z.boolean().default(false),
  });
  const data = schema.parse(req.body);
  const warehouse = await prisma.warehouse.create({
    data: { ...data, storeId: req.user!.storeId },
  });
  return sendCreated(res, warehouse);
};

export const createTransfer = async (req: Request, res: Response) => {
  const schema = z.object({
    toStoreId: z.string(),
    fromWarehouseId: z.string(),
    toWarehouseId: z.string(),
    items: z.array(z.object({
      productId: z.string(),
      quantity: z.number().int().positive(),
    })),
    notes: z.string().optional(),
  });
  const data = schema.parse(req.body);
  const refNo = `TRF-${Date.now()}`;

  const transfer = await prisma.inventoryTransfer.create({
    data: {
      fromStoreId: req.user!.storeId,
      toStoreId: data.toStoreId,
      fromWarehouseId: data.fromWarehouseId,
      toWarehouseId: data.toWarehouseId,
      referenceNo: refNo,
      notes: data.notes,
      createdBy: req.user!.id,
      items: { create: data.items },
    },
    include: { items: true },
  });

  return sendCreated(res, transfer);
};

export const getPurchaseOrders = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const [orders, total] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where: { storeId: req.user!.storeId },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.purchaseOrder.count({ where: { storeId: req.user!.storeId } }),
  ]);
  return paginate(res, orders, total, page, limit);
};

export const createPurchaseOrder = async (req: Request, res: Response) => {
  const schema = z.object({
    supplierId: z.string(),
    expectedDate: z.string().optional(),
    items: z.array(z.object({
      productId: z.string(),
      quantity: z.number().int().positive(),
      costPrice: z.number().min(0),
      taxRate: z.number().min(0).default(0),
    })),
    notes: z.string().optional(),
  });
  const data = schema.parse(req.body);

  const subtotal = data.items.reduce((s, i) => s + i.costPrice * i.quantity, 0);
  const taxAmount = data.items.reduce((s, i) => s + i.costPrice * i.quantity * (i.taxRate / 100), 0);
  const totalAmount = subtotal + taxAmount;

  const order = await prisma.purchaseOrder.create({
    data: {
      storeId: req.user!.storeId,
      supplierId: data.supplierId,
      orderNo: `PO-${Date.now()}`,
      expectedDate: data.expectedDate ? new Date(data.expectedDate) : null,
      subtotal,
      taxAmount,
      totalAmount,
      notes: data.notes,
      createdBy: req.user!.id,
      items: { create: data.items.map((i) => ({ ...i, totalAmount: i.costPrice * i.quantity })) },
    },
    include: { items: true, supplier: true },
  });

  return sendCreated(res, order);
};

export const receivePurchaseOrder = async (req: Request, res: Response) => {
  const schema = z.object({
    warehouseId: z.string(),
    items: z.array(z.object({
      purchaseItemId: z.string(),
      receivedQty: z.number().int().min(0),
    })),
  });
  const { warehouseId, items } = schema.parse(req.body);

  const order = await prisma.purchaseOrder.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
    include: { items: true },
  });
  if (!order) throw new AppError('Purchase order not found', 404);

  await prisma.$transaction(async (tx) => {
    for (const received of items) {
      const poItem = order.items.find((i) => i.id === received.purchaseItemId);
      if (!poItem) continue;

      await tx.purchaseOrderItem.update({
        where: { id: poItem.id },
        data: { receivedQty: { increment: received.receivedQty } },
      });

      const inv = await tx.inventory.upsert({
        where: {
          productId_variantId_warehouseId: {
            productId: poItem.productId,
            variantId: poItem.variantId ?? '',
            warehouseId,
          },
        },
        update: { quantity: { increment: received.receivedQty } },
        create: {
          storeId: req.user!.storeId,
          productId: poItem.productId,
          warehouseId,
          quantity: received.receivedQty,
        },
      });

      await tx.stockMovement.create({
        data: {
          storeId: req.user!.storeId,
          productId: poItem.productId,
          warehouseId,
          type: 'STOCK_IN',
          quantity: received.receivedQty,
          balanceQty: inv.quantity,
          costPrice: poItem.costPrice,
          reference: order.orderNo,
          createdBy: req.user!.id,
        },
      });
    }

    const allReceived = order.items.every((i) => {
      const r = items.find((ri) => ri.purchaseItemId === i.id);
      return (i.receivedQty + (r?.receivedQty || 0)) >= i.quantity;
    });

    await tx.purchaseOrder.update({
      where: { id: order.id },
      data: { status: allReceived ? 'RECEIVED' : 'PARTIAL', receivedDate: new Date() },
    });
  });

  return sendSuccess(res, null, 'Goods received');
};
