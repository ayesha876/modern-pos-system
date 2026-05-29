import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { generateReceiptNo, parsePaginationParams } from '../../utils/helpers';
import { z } from 'zod';

const saleItemSchema = z.object({
  productId: z.string(),
  variantId: z.string().optional(),
  quantity: z.number().positive(),
  unitPrice: z.number().min(0),
  discountRate: z.number().min(0).max(100).default(0),
  discountAmount: z.number().min(0).default(0),
  notes: z.string().optional(),
});

const createSaleSchema = z.object({
  customerId: z.string().optional(),
  items: z.array(saleItemSchema).min(1),
  discountRate: z.number().min(0).max(100).default(0),
  discountAmount: z.number().min(0).default(0),
  taxRate: z.number().min(0).default(0),
  serviceCharge: z.number().min(0).default(0),
  payments: z.array(z.object({
    method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_WALLET', 'CREDIT']),
    amount: z.number().positive(),
    reference: z.string().optional(),
  })).min(1),
  loyaltyPointsUsed: z.number().int().min(0).default(0),
  notes: z.string().optional(),
  status: z.enum(['COMPLETED', 'HELD']).default('COMPLETED'),
});

export const createSale = async (req: Request, res: Response) => {
  const data = createSaleSchema.parse(req.body);

  const store = await prisma.store.findUnique({ where: { id: req.user!.storeId } });
  if (!store) throw new AppError('Store not found', 404);

  const productIds = data.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, storeId: req.user!.storeId },
    include: { inventory: { where: { storeId: req.user!.storeId } } },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  const saleItems = data.items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) throw new AppError(`Product ${item.productId} not found`, 404);

    const totalInventory = product.inventory.reduce((s, i) => s + i.quantity, 0);
    if (product.isTrackStock && data.status === 'COMPLETED' && totalInventory < item.quantity) {
      throw new AppError(`Insufficient stock for ${product.name}`, 400);
    }

    const lineTotal = item.unitPrice * item.quantity;
    const discAmt = item.discountAmount || (lineTotal * item.discountRate) / 100;
    const taxableAmt = lineTotal - discAmt;
    const taxAmt = (taxableAmt * Number(product.taxRate)) / 100;

    return {
      productId: item.productId,
      variantId: item.variantId,
      productName: product.name,
      sku: product.sku,
      barcode: product.barcode || '',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      costPrice: Number(product.costPrice),
      discountAmount: discAmt,
      discountRate: item.discountRate,
      taxRate: Number(product.taxRate),
      taxAmount: taxAmt,
      totalAmount: taxableAmt,
      notes: item.notes,
    };
  });

  const subtotal = saleItems.reduce((s, i) => s + i.totalAmount, 0);
  const overallDisc = data.discountAmount || (subtotal * data.discountRate) / 100;
  const taxAmt = saleItems.reduce((s, i) => s + i.taxAmount, 0);
  const totalAmount = subtotal - overallDisc + taxAmt + data.serviceCharge;
  const paidAmount = data.payments.reduce((s, p) => s + p.amount, 0);
  const changeAmount = Math.max(0, paidAmount - totalAmount);

  // BUG-09: payments must fully cover total for completed sales
  if (data.status === 'COMPLETED' && paidAmount < totalAmount - 0.001) {
    throw new AppError(`Payment of ${paidAmount.toFixed(2)} is insufficient for total of ${totalAmount.toFixed(2)}`, 400);
  }

  // BUG-02: validate loyalty points balance before use
  if (data.loyaltyPointsUsed > 0 && data.customerId) {
    const cust = await prisma.customer.findUnique({ where: { id: data.customerId } });
    if (!cust || cust.loyaltyPoints < data.loyaltyPointsUsed) {
      throw new AppError('Insufficient loyalty points', 400);
    }
  }

  const receiptNo = generateReceiptNo(store.code);

  const sale = await prisma.$transaction(async (tx) => {
    const newSale = await tx.sale.create({
      data: {
        storeId: req.user!.storeId,
        cashierId: req.user!.id,
        customerId: data.customerId,
        receiptNo,
        status: data.status,
        subtotal,
        discountAmount: overallDisc,
        discountRate: data.discountRate,
        taxAmount: taxAmt,
        serviceCharge: data.serviceCharge,
        totalAmount,
        paidAmount,
        changeAmount,
        loyaltyPointsUsed: data.loyaltyPointsUsed,
        notes: data.notes,
        completedAt: data.status === 'COMPLETED' ? new Date() : null,
        items: { create: saleItems },
        payments: {
          create: data.payments.map((p) => ({
            method: p.method,
            amount: p.amount,
            reference: p.reference,
          })),
        },
      },
      include: { items: true, payments: true, customer: true, cashier: { select: { firstName: true, lastName: true } } },
    });

    if (data.status === 'COMPLETED') {
      for (const item of data.items) {
        const invRecord = await tx.inventory.findFirst({
          where: { productId: item.productId, storeId: req.user!.storeId },
          orderBy: { quantity: 'desc' },
        });

        if (invRecord && productMap.get(item.productId)?.isTrackStock) {
          const newQty = invRecord.quantity - item.quantity;
          await tx.inventory.update({
            where: { id: invRecord.id },
            data: { quantity: Math.max(0, newQty) },
          });

          await tx.stockMovement.create({
            data: {
              storeId: req.user!.storeId,
              productId: item.productId,
              variantId: item.variantId,
              warehouseId: invRecord.warehouseId,
              type: 'STOCK_OUT',
              quantity: -item.quantity,
              balanceQty: Math.max(0, newQty),
              reference: receiptNo,
              createdBy: req.user!.id,
            },
          });
        }
      }

      if (data.customerId) {
        const pointsEarned = Math.floor(totalAmount / 10);
        const netPointChange = pointsEarned - data.loyaltyPointsUsed;

        await tx.customer.update({
          where: { id: data.customerId },
          data: {
            loyaltyPoints: { increment: netPointChange },
            totalPurchases: { increment: totalAmount },
            totalOrders: { increment: 1 },
          },
        });

        if (pointsEarned > 0) {
          await tx.loyaltyHistory.create({
            data: {
              customerId: data.customerId,
              points: pointsEarned,
              type: 'EARNED',
              description: `Sale ${receiptNo}`,
              saleId: newSale.id,
            },
          });
        }

        // BUG-15: record points redeemed in loyalty history
        if (data.loyaltyPointsUsed > 0) {
          await tx.loyaltyHistory.create({
            data: {
              customerId: data.customerId,
              points: -data.loyaltyPointsUsed,
              type: 'REDEEMED',
              description: `Points redeemed on sale ${receiptNo}`,
              saleId: newSale.id,
            },
          });
        }
      }
    }

    return newSale;
  });

  return sendCreated(res, sale, 'Sale created');
};

export const getSales = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { status, cashierId, customerId, dateFrom, dateTo } = req.query;

  const where: Record<string, unknown> = {
    storeId: req.user!.storeId,
    ...(status && { status }),
    ...(customerId && { customerId }),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom && { gte: new Date(String(dateFrom)) }),
            ...(dateTo && { lte: new Date(String(dateTo)) }),
          },
        }
      : {}),
  };

  // API-03: CASHIER role can only see their own sales
  if (req.user!.role === 'CASHIER') {
    where.cashierId = req.user!.id;
  } else if (cashierId) {
    where.cashierId = cashierId;
  }

  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        cashier: { select: { firstName: true, lastName: true } },
        customer: { select: { firstName: true, lastName: true } },
        payments: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.sale.count({ where }),
  ]);

  return paginate(res, sales, total, page, limit);
};

export const getSaleById = async (req: Request, res: Response) => {
  const sale = await prisma.sale.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
    include: {
      items: { include: { product: { select: { name: true, imageUrls: true } } } },
      payments: true,
      cashier: { select: { firstName: true, lastName: true } },
      customer: true,
    },
  });
  if (!sale) throw new AppError('Sale not found', 404);
  return sendSuccess(res, sale);
};

export const voidSale = async (req: Request, res: Response) => {
  const sale = await prisma.sale.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
    include: { items: true },
  });
  if (!sale) throw new AppError('Sale not found', 404);
  if (sale.status === 'VOIDED') throw new AppError('Sale already voided', 400);

  await prisma.$transaction(async (tx) => {
    await tx.sale.update({ where: { id: sale.id }, data: { status: 'VOIDED' } });

    // BUG-01: only restore stock for COMPLETED sales — HELD sales never deducted stock
    if (sale.status === 'COMPLETED') {
      for (const item of sale.items) {
        // productId is null when the product has been deleted — no stock to restore
        if (!item.productId) continue;
        const inv = await tx.inventory.findFirst({
          where: { productId: item.productId, storeId: req.user!.storeId },
        });
        if (inv) {
          const newQty = inv.quantity + Number(item.quantity);
          await tx.inventory.update({
            where: { id: inv.id },
            data: { quantity: newQty },
          });

          // BUG-07: create stock movement record for the reversal
          await tx.stockMovement.create({
            data: {
              storeId: req.user!.storeId,
              productId: item.productId,
              warehouseId: inv.warehouseId,
              type: 'STOCK_IN',
              quantity: Number(item.quantity),
              balanceQty: newQty,
              reference: `VOID-${sale.receiptNo}`,
              notes: `Voided sale ${sale.receiptNo}`,
              createdBy: req.user!.id,
            },
          });
        }
      }
    }
  });

  return sendSuccess(res, null, 'Sale voided');
};

export const refundSale = async (req: Request, res: Response) => {
  const schema = z.object({
    items: z.array(z.object({ saleItemId: z.string(), quantity: z.number().positive() })),
    reason: z.string().optional(),
  });
  const { items, reason } = schema.parse(req.body);

  const sale = await prisma.sale.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId, status: 'COMPLETED' },
    include: { items: true },
  });
  if (!sale) throw new AppError('Sale not found or not refundable', 404);

  let refundTotal = 0;
  const refundItems = items.map((ri) => {
    const saleItem = sale.items.find((si) => si.id === ri.saleItemId);
    if (!saleItem) throw new AppError(`Sale item ${ri.saleItemId} not found`, 404);
    if (ri.quantity > Number(saleItem.quantity)) throw new AppError('Refund quantity exceeds sold quantity', 400);
    const unitNet = Number(saleItem.unitPrice) - Number(saleItem.discountAmount) / Number(saleItem.quantity);
    const amount = unitNet * ri.quantity;
    refundTotal += amount;
    return { ...ri, productId: saleItem.productId, amount, totalQty: Number(saleItem.quantity) };
  });

  const receiptNo = generateReceiptNo('REF');

  await prisma.$transaction(async (tx) => {
    await tx.sale.create({
      data: {
        storeId: req.user!.storeId,
        cashierId: req.user!.id,
        customerId: sale.customerId,
        receiptNo,
        status: 'REFUNDED',
        subtotal: -refundTotal,
        discountAmount: 0,
        taxAmount: 0,
        serviceCharge: 0,
        totalAmount: -refundTotal,
        paidAmount: -refundTotal,
        changeAmount: 0,
        notes: reason,
        parentSaleId: sale.id,
        completedAt: new Date(),
      },
    });

    for (const item of refundItems) {
      // productId is null when the product has been deleted — no stock to restore
      if (!item.productId) continue;
      const inv = await tx.inventory.findFirst({
        where: { productId: item.productId, storeId: req.user!.storeId },
      });
      if (inv) {
        await tx.inventory.update({
          where: { id: inv.id },
          data: { quantity: { increment: item.quantity } },
        });
      }
    }

    // BUG-03: check quantities, not just line count, to determine full vs partial refund
    const isFullRefund = refundItems.every(
      (ri) => ri.quantity === ri.totalQty
    ) && refundItems.length === sale.items.length;

    await tx.sale.update({
      where: { id: sale.id },
      data: { status: isFullRefund ? 'REFUNDED' : 'PARTIAL_REFUND' },
    });
  });

  return sendSuccess(res, null, 'Refund processed');
};

export const getHeldSales = async (req: Request, res: Response) => {
  const sales = await prisma.sale.findMany({
    where: { storeId: req.user!.storeId, status: 'HELD', cashierId: req.user!.id },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  });
  return sendSuccess(res, sales);
};
