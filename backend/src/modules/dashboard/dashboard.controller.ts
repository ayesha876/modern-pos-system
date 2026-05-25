import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess } from '../../utils/response';

export const getDashboardStats = async (req: Request, res: Response) => {
  const storeId = req.user!.storeId;
  const now = new Date();

  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now); todayEnd.setHours(23, 59, 59, 999);

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const [
    todaySales, weeklySales, monthlySales, prevMonthSales,
    topProducts, allTrackedProducts, recentSales,
    customerCount, inventoryValue, pendingOrders,
  ] = await Promise.all([
    prisma.sale.aggregate({
      where: { storeId, status: 'COMPLETED', createdAt: { gte: todayStart, lte: todayEnd } },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.sale.aggregate({
      where: { storeId, status: 'COMPLETED', createdAt: { gte: weekStart } },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.sale.aggregate({
      where: { storeId, status: 'COMPLETED', createdAt: { gte: monthStart } },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.sale.aggregate({
      where: { storeId, status: 'COMPLETED', createdAt: { gte: prevMonthStart, lte: prevMonthEnd } },
      _sum: { totalAmount: true },
    }),
    prisma.saleItem.groupBy({
      by: ['productId', 'productName'],
      where: { sale: { storeId, status: 'COMPLETED', createdAt: { gte: monthStart } } },
      _sum: { quantity: true, totalAmount: true },
      orderBy: { _sum: { totalAmount: 'desc' } },
      take: 10,
    }),
    prisma.product.findMany({
      where: { storeId, status: 'ACTIVE', isTrackStock: true },
      select: {
        id: true, name: true, sku: true, minStock: true,
        inventory: { select: { quantity: true } },
      },
    }),
    prisma.sale.findMany({
      where: { storeId, status: { not: 'HELD' } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        cashier: { select: { firstName: true, lastName: true } },
        customer: { select: { firstName: true, lastName: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.customer.count({ where: { storeId, isActive: true } }),
    prisma.inventory.findMany({
      where: { storeId },
      include: { product: { select: { costPrice: true } } },
    }),
    prisma.purchaseOrder.count({ where: { storeId, status: { in: ['PENDING', 'APPROVED'] } } }),
  ]);

  const lowStockProducts = allTrackedProducts
    .map((p) => ({ ...p, totalStock: p.inventory.reduce((s, i) => s + i.quantity, 0) }))
    .filter((p) => p.totalStock <= p.minStock)
    .sort((a, b) => a.totalStock - b.totalStock)
    .slice(0, 10);

  const totalInventoryValue = inventoryValue.reduce(
    (sum, inv) => sum + inv.quantity * Number(inv.product.costPrice),
    0
  );

  const monthlyRevenue = Number(monthlySales._sum.totalAmount || 0);
  const prevMonthRevenue = Number(prevMonthSales._sum.totalAmount || 0);
  const revenueGrowth = prevMonthRevenue > 0
    ? ((monthlyRevenue - prevMonthRevenue) / prevMonthRevenue) * 100
    : 0;

  const since7Days = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const last7Days = await prisma.$queryRaw<{ date: string; revenue: number; orders: number }[]>`
    SELECT
      DATE("createdAt") as date,
      CAST(SUM("totalAmount") AS REAL) as revenue,
      CAST(COUNT(*) AS INTEGER) as orders
    FROM sales
    WHERE "storeId" = ${storeId}
      AND status = 'COMPLETED'
      AND "createdAt" >= ${since7Days}
    GROUP BY DATE("createdAt")
    ORDER BY date ASC
  `;

  return sendSuccess(res, {
    today: {
      revenue: Number(todaySales._sum.totalAmount || 0),
      transactions: todaySales._count.id,
    },
    weekly: {
      revenue: Number(weeklySales._sum.totalAmount || 0),
      transactions: weeklySales._count.id,
    },
    monthly: {
      revenue: monthlyRevenue,
      transactions: monthlySales._count.id,
      growth: Math.round(revenueGrowth * 100) / 100,
    },
    topProducts,
    lowStockProducts,
    recentTransactions: recentSales,
    metrics: {
      customers: customerCount,
      inventoryValue: totalInventoryValue,
      pendingOrders,
    },
    salesChart: last7Days,
  });
};
