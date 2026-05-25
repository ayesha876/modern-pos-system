import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { ReportService } from './reports.service';
import { z } from 'zod';

const dateRangeSchema = z.object({
  dateFrom: z.string(),
  dateTo: z.string(),
  storeId: z.string().optional(),
});

// Convert a range string like '7d', '30d', '90d', '365d' → { dateFrom, dateTo }
function rangeToDateRange(range: string): { dateFrom: Date; dateTo: Date } {
  const dateTo = new Date();
  dateTo.setHours(23, 59, 59, 999);
  const days = range === '7d' ? 7 : range === '90d' ? 90 : range === '365d' ? 365 : 30;
  const dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  dateFrom.setHours(0, 0, 0, 0);
  return { dateFrom, dateTo };
}

export const getSalesReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getSalesReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const getProductReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getProductReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const getInventoryReport = async (req: Request, res: Response) => {
  const report = await ReportService.getInventoryReport(req.user!.storeId);
  return sendSuccess(res, report);
};

export const getCustomerReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getCustomerReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

export const getFinancialReport = async (req: Request, res: Response) => {
  const { dateFrom, dateTo } = dateRangeSchema.parse(req.query);
  const report = await ReportService.getFinancialReport(req.user!.storeId, new Date(dateFrom), new Date(dateTo));
  return sendSuccess(res, report);
};

function parseDateRange(query: Record<string, unknown>): { dateFrom: Date; dateTo: Date; fromStr: string; toStr: string } {
  if (query.range) {
    const { dateFrom, dateTo } = rangeToDateRange(String(query.range));
    return { dateFrom, dateTo, fromStr: dateFrom.toISOString().split('T')[0], toStr: dateTo.toISOString().split('T')[0] };
  }
  const { dateFrom: f, dateTo: t } = dateRangeSchema.parse(query);
  return { dateFrom: new Date(f), dateTo: new Date(t), fromStr: f, toStr: t };
}

export const exportSalesPDF = async (req: Request, res: Response) => {
  const { dateFrom, dateTo, fromStr, toStr } = parseDateRange(req.query as Record<string, unknown>);
  const pdfBuffer = await ReportService.generateSalesPDF(req.user!.storeId, dateFrom, dateTo);

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="sales-report-${fromStr}-${toStr}.pdf"`,
    'Content-Length': pdfBuffer.length,
  });
  res.send(pdfBuffer);
};

export const exportSalesExcel = async (req: Request, res: Response) => {
  const { dateFrom, dateTo, fromStr, toStr } = parseDateRange(req.query as Record<string, unknown>);
  const buffer = await ReportService.generateSalesExcel(req.user!.storeId, dateFrom, dateTo);

  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="sales-report-${fromStr}-${toStr}.xlsx"`,
    'Content-Length': buffer.length,
  });
  res.send(buffer);
};

export const exportSalesCSV = async (req: Request, res: Response) => {
  const { dateFrom, dateTo, fromStr, toStr } = parseDateRange(req.query as Record<string, unknown>);
  const { prisma } = await import('../../config/database');

  const sales = await prisma.sale.findMany({
    where: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } },
    orderBy: { createdAt: 'desc' },
    include: {
      cashier: { select: { firstName: true, lastName: true } },
      _count: { select: { items: true } },
    },
  });

  const rows = sales.map((s) => ({
    'Receipt No': s.receiptNo,
    Date: new Date(s.createdAt).toISOString().split('T')[0],
    Cashier: s.cashier ? `${s.cashier.firstName} ${s.cashier.lastName}` : '',
    Items: s._count.items,
    'Subtotal': Number(s.subtotal),
    'Discount': Number(s.discountAmount),
    'Tax': Number(s.taxAmount),
    'Total': Number(s.totalAmount),
  }));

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

  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="sales-report-${fromStr}-${toStr}.csv"` });
  return res.send('﻿' + csv);
};

export const exportInventoryExcel = async (req: Request, res: Response) => {
  const buffer = await ReportService.generateInventoryExcel(req.user!.storeId);
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="inventory-report.xlsx"',
  });
  res.send(buffer);
};

export const exportInventoryCSV = async (req: Request, res: Response) => {
  const { prisma } = await import('../../config/database');

  const inventory = await prisma.inventory.findMany({
    where: { storeId: req.user!.storeId },
    include: {
      product: { include: { category: { select: { name: true } }, brand: { select: { name: true } } } },
    },
    orderBy: { product: { name: 'asc' } },
  });

  const rows = inventory.map((i) => ({
    SKU: i.product.sku,
    Name: i.product.name,
    Category: i.product.category?.name ?? '',
    Brand: i.product.brand?.name ?? '',
    Quantity: i.quantity,
    'Min Stock': i.product.minStock,
    'Cost Price': Number(i.product.costPrice),
    'Selling Price': Number(i.product.sellingPrice),
    'Stock Value': i.quantity * Number(i.product.costPrice),
    Status: i.product.status,
  }));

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

  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="inventory-report.csv"' });
  return res.send('﻿' + csv);
};

export const exportTopProductsExcel = async (req: Request, res: Response) => {
  const range = String(req.query.range || '30d');
  const { dateFrom, dateTo } = rangeToDateRange(range);
  const { prisma } = await import('../../config/database');
  const ExcelJS = (await import('exceljs')).default;

  const products = await prisma.saleItem.groupBy({
    by: ['productId', 'productName', 'sku'],
    where: { sale: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } } },
    _sum: { quantity: true, totalAmount: true },
    orderBy: { _sum: { totalAmount: 'desc' } },
    take: 50,
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = 'POS System';
  const ws = wb.addWorksheet('Top Products');
  ws.columns = [
    { header: '#', key: 'rank', width: 6 },
    { header: 'Product Name', key: 'productName', width: 32 },
    { header: 'SKU', key: 'sku', width: 18 },
    { header: 'Units Sold', key: 'qty', width: 14 },
    { header: 'Revenue', key: 'revenue', width: 16 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6366F1' } };
  products.forEach((p, i) => ws.addRow({
    rank: i + 1,
    productName: p.productName,
    sku: p.sku,
    qty: Number(p._sum.quantity || 0),
    revenue: Number(p._sum.totalAmount || 0),
  }));

  const buffer = await wb.xlsx.writeBuffer();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="top-products-${range}.xlsx"`,
  });
  res.send(buffer);
};

export const getDailyClosing = async (req: Request, res: Response) => {
  const { date } = z.object({ date: z.string() }).parse(req.query);
  const report = await ReportService.getDailyClosingReport(req.user!.storeId, new Date(date));
  return sendSuccess(res, report);
};

// ─── Range-based endpoints (used by frontend Reports page) ────────────────────

export const getSalesSummary = async (req: Request, res: Response) => {
  const range = String(req.query.range || '30d');
  const { dateFrom, dateTo } = rangeToDateRange(range);
  const { prisma } = await import('../../config/database');

  const [agg, prev] = await Promise.all([
    prisma.sale.aggregate({
      where: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } },
      _sum: { totalAmount: true, discountAmount: true, taxAmount: true },
      _count: { id: true },
      _avg: { totalAmount: true },
    }),
    prisma.sale.aggregate({
      where: {
        storeId: req.user!.storeId, status: 'COMPLETED',
        createdAt: {
          gte: new Date(dateFrom.getTime() - (dateTo.getTime() - dateFrom.getTime())),
          lte: dateFrom,
        },
      },
      _sum: { totalAmount: true },
    }),
  ]);

  const totalRevenue = Number(agg._sum.totalAmount || 0);
  const prevRevenue = Number(prev._sum.totalAmount || 0);
  const growth = prevRevenue > 0 ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : 0;

  return sendSuccess(res, {
    totalRevenue,
    totalOrders: agg._count.id,
    avgOrderValue: Number(agg._avg.totalAmount || 0),
    totalTax: Number(agg._sum.taxAmount || 0),
    totalDiscount: Number(agg._sum.discountAmount || 0),
    growth: Math.round(growth * 100) / 100,
  });
};

export const getSalesChart = async (req: Request, res: Response) => {
  const range = String(req.query.range || '30d');
  const { dateFrom, dateTo } = rangeToDateRange(range);
  const { prisma } = await import('../../config/database');

  const rows = await prisma.$queryRaw<{ date: string; revenue: number; orders: number }[]>`
    SELECT DATE("createdAt") as date,
      CAST(SUM("totalAmount") AS REAL) as revenue,
      CAST(COUNT(*) AS INTEGER) as orders
    FROM sales
    WHERE "storeId" = ${req.user!.storeId}
      AND status = 'COMPLETED'
      AND "createdAt" BETWEEN ${dateFrom.toISOString()} AND ${dateTo.toISOString()}
    GROUP BY DATE("createdAt")
    ORDER BY date ASC
  `;

  return sendSuccess(res, rows);
};

export const getTopProducts = async (req: Request, res: Response) => {
  const range = String(req.query.range || '30d');
  const limit = parseInt(String(req.query.limit || '10'));
  const { dateFrom, dateTo } = rangeToDateRange(range);
  const { prisma } = await import('../../config/database');

  const products = await prisma.saleItem.groupBy({
    by: ['productId', 'productName', 'sku'],
    where: { sale: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } } },
    _sum: { quantity: true, totalAmount: true },
    orderBy: { _sum: { totalAmount: 'desc' } },
    take: limit,
  });

  return sendSuccess(res, products.map((p) => ({
    productId: p.productId,
    productName: p.productName,
    sku: p.sku,
    totalQty: Number(p._sum.quantity || 0),
    totalRevenue: Number(p._sum.totalAmount || 0),
  })));
};

export const getSalesPayments = async (req: Request, res: Response) => {
  const range = String(req.query.range || '30d');
  const { dateFrom, dateTo } = rangeToDateRange(range);
  const { prisma } = await import('../../config/database');

  const payments = await prisma.salePayment.groupBy({
    by: ['method'],
    where: { sale: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } } },
    _sum: { amount: true },
    _count: { id: true },
  });

  return sendSuccess(res, payments.map((p) => ({
    method: p.method,
    count: p._count.id,
    total: Number(p._sum.amount || 0),
  })));
};

export const getInventorySummary = async (req: Request, res: Response) => {
  const { prisma } = await import('../../config/database');

  const [inventory, categories] = await Promise.all([
    prisma.inventory.findMany({
      where: { storeId: req.user!.storeId },
      include: { product: { select: { costPrice: true, minStock: true, status: true, categoryId: true } } },
    }),
    prisma.category.findMany({ select: { id: true, name: true } }),
  ]);

  const active = inventory.filter((i) => i.product.status === 'ACTIVE');
  const totalValue = active.reduce((s, i) => s + i.quantity * Number(i.product.costPrice), 0);
  const lowStock = active.filter((i) => i.quantity > 0 && i.quantity <= i.product.minStock).length;
  const outOfStock = active.filter((i) => i.quantity === 0).length;

  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const byCategoryMap: Record<string, number> = {};
  for (const inv of active) {
    const catId = inv.product.categoryId || 'Uncategorized';
    const catName = catMap[catId] || 'Uncategorized';
    byCategoryMap[catName] = (byCategoryMap[catName] || 0) + inv.quantity * Number(inv.product.costPrice);
  }

  return sendSuccess(res, {
    totalProducts: new Set(active.map((i) => i.productId)).size,
    totalValue,
    lowStock,
    outOfStock,
    byCategory: Object.entries(byCategoryMap).map(([name, value]) => ({ name, value })),
  });
};

export const getCustomerSummary = async (req: Request, res: Response) => {
  const range = String(req.query.range || '30d');
  const { dateFrom, dateTo } = rangeToDateRange(range);
  const { prisma } = await import('../../config/database');

  const [newCustomers, activeCustomers, topSales, totalSpend] = await Promise.all([
    prisma.customer.count({ where: { isActive: true, createdAt: { gte: dateFrom, lte: dateTo } } }),
    prisma.customer.count({ where: { isActive: true } }),
    prisma.sale.groupBy({
      by: ['customerId'],
      where: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo }, customerId: { not: null } },
      _sum: { totalAmount: true },
      _count: { id: true },
      orderBy: { _sum: { totalAmount: 'desc' } },
      take: 10,
    }),
    prisma.sale.aggregate({
      where: { storeId: req.user!.storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo }, customerId: { not: null } },
      _sum: { totalAmount: true },
      _count: { customerId: true },
    }),
  ]);

  const customerIds = topSales.map((s) => s.customerId!);
  const customers = await prisma.customer.findMany({ where: { id: { in: customerIds } } });
  const custMap = Object.fromEntries(customers.map((c) => [c.id, `${c.firstName} ${c.lastName}`]));

  const totalRevenue = Number(totalSpend._sum.totalAmount || 0);
  const uniqueCustomers = totalSpend._count.customerId || 0;

  return sendSuccess(res, {
    newCustomers,
    activeCustomers,
    returningCustomers: Math.max(0, uniqueCustomers - newCustomers),
    avgSpend: uniqueCustomers > 0 ? totalRevenue / uniqueCustomers : 0,
    topCustomers: topSales.map((s) => ({
      name: custMap[s.customerId!] || 'Unknown',
      orders: s._count.id,
      spent: Number(s._sum.totalAmount || 0),
    })),
  });
};
