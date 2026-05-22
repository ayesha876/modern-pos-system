import { prisma } from '../../config/database';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

export class ReportService {
  static async getSalesReport(storeId: string, dateFrom: Date, dateTo: Date) {
    const where = { storeId, status: 'COMPLETED' as const, createdAt: { gte: dateFrom, lte: dateTo } };

    const [summary, byPayment, byDay] = await Promise.all([
      prisma.sale.aggregate({
        where,
        _sum: { totalAmount: true, discountAmount: true, taxAmount: true, paidAmount: true },
        _count: { id: true },
        _avg: { totalAmount: true },
      }),
      prisma.salePayment.groupBy({
        by: ['method'],
        where: { sale: where },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.$queryRaw<{ date: string; revenue: number; orders: number }[]>`
        SELECT DATE("createdAt") as date,
          CAST(SUM("totalAmount") AS REAL) as revenue,
          CAST(COUNT(*) AS INTEGER) as orders
        FROM sales WHERE "storeId" = ${storeId} AND status = 'COMPLETED'
          AND "createdAt" BETWEEN ${dateFrom.toISOString()} AND ${dateTo.toISOString()}
        GROUP BY DATE("createdAt") ORDER BY date
      `,
    ]);

    return { summary, byPayment, byDay };
  }

  static async getProductReport(storeId: string, dateFrom: Date, dateTo: Date) {
    const topProducts = await prisma.saleItem.groupBy({
      by: ['productId', 'productName', 'sku'],
      where: { sale: { storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } } },
      _sum: { quantity: true, totalAmount: true, costPrice: true },
      _count: { id: true },
      orderBy: { _sum: { totalAmount: 'desc' } },
      take: 50,
    });

    const profitByProduct = topProducts.map((p) => ({
      ...p,
      profit: Number(p._sum.totalAmount || 0) - Number(p._sum.costPrice || 0) * Number(p._sum.quantity || 0),
    }));

    return profitByProduct;
  }

  static async getInventoryReport(storeId: string) {
    const inventory = await prisma.inventory.findMany({
      where: { storeId },
      include: {
        product: {
          select: { name: true, sku: true, barcode: true, costPrice: true, sellingPrice: true, minStock: true },
        },
        warehouse: { select: { name: true } },
      },
    });

    const summary = inventory.map((inv) => ({
      ...inv,
      stockValue: inv.quantity * Number(inv.product.costPrice),
      retailValue: inv.quantity * Number(inv.product.sellingPrice),
      isLowStock: inv.quantity <= inv.product.minStock,
    }));

    const totalCostValue = summary.reduce((s, i) => s + i.stockValue, 0);
    const totalRetailValue = summary.reduce((s, i) => s + i.retailValue, 0);
    const lowStockCount = summary.filter((i) => i.isLowStock).length;

    return { items: summary, totalCostValue, totalRetailValue, lowStockCount };
  }

  static async getCustomerReport(storeId: string, dateFrom: Date, dateTo: Date) {
    const [newCustomers, topCustomers] = await Promise.all([
      prisma.customer.count({ where: { createdAt: { gte: dateFrom, lte: dateTo } } }),
      prisma.sale.groupBy({
        by: ['customerId'],
        where: { storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo }, customerId: { not: null } },
        _sum: { totalAmount: true },
        _count: { id: true },
        orderBy: { _sum: { totalAmount: 'desc' } },
        take: 20,
      }),
    ]);

    return { newCustomers, topCustomers };
  }

  static async getFinancialReport(storeId: string, dateFrom: Date, dateTo: Date) {
    const [revenue, expenses, taxCollected] = await Promise.all([
      prisma.sale.aggregate({
        where: { storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } },
        _sum: { totalAmount: true, taxAmount: true, discountAmount: true, serviceCharge: true },
      }),
      prisma.expense.aggregate({
        where: { storeId, expenseDate: { gte: dateFrom, lte: dateTo } },
        _sum: { amount: true },
      }),
      prisma.sale.aggregate({
        where: { storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } },
        _sum: { taxAmount: true },
      }),
    ]);

    const totalRevenue = Number(revenue._sum.totalAmount || 0);
    const totalExpenses = Number(expenses._sum.amount || 0);
    const netProfit = totalRevenue - totalExpenses;

    return {
      revenue: totalRevenue,
      expenses: totalExpenses,
      netProfit,
      profitMargin: totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0,
      taxCollected: Number(taxCollected._sum.taxAmount || 0),
      discountsGiven: Number(revenue._sum.discountAmount || 0),
    };
  }

  static async getDailyClosingReport(storeId: string, date: Date) {
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(date); end.setHours(23, 59, 59, 999);

    const [sales, expenses, shifts] = await Promise.all([
      prisma.sale.findMany({
        where: { storeId, createdAt: { gte: start, lte: end } },
        include: { payments: true },
      }),
      prisma.expense.findMany({
        where: { storeId, expenseDate: { gte: start, lte: end } },
      }),
      prisma.shift.findMany({
        where: { storeId, openedAt: { gte: start, lte: end } },
        include: { user: { select: { firstName: true, lastName: true } } },
      }),
    ]);

    const completed = sales.filter((s) => s.status === 'COMPLETED');
    const revenue = completed.reduce((s, sale) => s + Number(sale.totalAmount), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

    return {
      date: date.toISOString().split('T')[0],
      totalTransactions: completed.length,
      revenue,
      expenses: totalExpenses,
      netCash: revenue - totalExpenses,
      shifts,
      voidedSales: sales.filter((s) => s.status === 'VOIDED').length,
    };
  }

  static async generateSalesPDF(storeId: string, dateFrom: Date, dateTo: Date): Promise<Buffer> {
    const store = await prisma.store.findUnique({ where: { id: storeId } });
    const report = await this.getSalesReport(storeId, dateFrom, dateTo);

    return new Promise((resolve) => {
      const doc = new PDFDocument({ margin: 50 });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      doc.fontSize(20).font('Helvetica-Bold').text(store?.name || 'POS System', { align: 'center' });
      doc.fontSize(14).font('Helvetica').text('Sales Report', { align: 'center' });
      doc.fontSize(10).text(`Period: ${dateFrom.toDateString()} - ${dateTo.toDateString()}`, { align: 'center' });
      doc.moveDown(2);

      doc.fontSize(14).font('Helvetica-Bold').text('Summary');
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
      doc.moveDown(0.5);

      const rows = [
        ['Total Transactions', String(report.summary._count.id)],
        ['Total Revenue', `$${Number(report.summary._sum.totalAmount || 0).toFixed(2)}`],
        ['Total Discounts', `$${Number(report.summary._sum.discountAmount || 0).toFixed(2)}`],
        ['Total Tax', `$${Number(report.summary._sum.taxAmount || 0).toFixed(2)}`],
        ['Avg. Transaction', `$${Number(report.summary._avg.totalAmount || 0).toFixed(2)}`],
      ];

      doc.fontSize(11).font('Helvetica');
      rows.forEach(([label, value]) => {
        doc.text(label, 50, doc.y, { continued: true });
        doc.text(value, { align: 'right' });
      });

      doc.moveDown(1.5);
      doc.fontSize(14).font('Helvetica-Bold').text('Sales by Payment Method');
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
      doc.moveDown(0.5);

      doc.fontSize(11).font('Helvetica');
      report.byPayment.forEach((p) => {
        doc.text(p.method, 50, doc.y, { continued: true });
        doc.text(`$${Number(p._sum.amount || 0).toFixed(2)}`, { align: 'right' });
      });

      doc.end();
    });
  }

  static async generateSalesExcel(storeId: string, dateFrom: Date, dateTo: Date): Promise<Buffer> {
    const sales = await prisma.sale.findMany({
      where: { storeId, status: 'COMPLETED', createdAt: { gte: dateFrom, lte: dateTo } },
      include: {
        cashier: { select: { firstName: true, lastName: true } },
        customer: { select: { firstName: true, lastName: true } },
        payments: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const wb = new ExcelJS.Workbook();
    wb.creator = 'POS System';
    const ws = wb.addWorksheet('Sales Report');

    ws.columns = [
      { header: 'Receipt No', key: 'receiptNo', width: 20 },
      { header: 'Date', key: 'date', width: 20 },
      { header: 'Cashier', key: 'cashier', width: 20 },
      { header: 'Customer', key: 'customer', width: 20 },
      { header: 'Subtotal', key: 'subtotal', width: 15 },
      { header: 'Discount', key: 'discount', width: 15 },
      { header: 'Tax', key: 'tax', width: 15 },
      { header: 'Total', key: 'total', width: 15 },
      { header: 'Paid', key: 'paid', width: 15 },
      { header: 'Payment Method', key: 'payment', width: 20 },
    ];

    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    sales.forEach((sale) => {
      ws.addRow({
        receiptNo: sale.receiptNo,
        date: sale.createdAt.toISOString().replace('T', ' ').substring(0, 19),
        cashier: `${sale.cashier.firstName} ${sale.cashier.lastName}`,
        customer: sale.customer ? `${sale.customer.firstName} ${sale.customer.lastName}` : 'Walk-in',
        subtotal: Number(sale.subtotal),
        discount: Number(sale.discountAmount),
        tax: Number(sale.taxAmount),
        total: Number(sale.totalAmount),
        paid: Number(sale.paidAmount),
        payment: sale.payments.map((p) => p.method).join(', '),
      });
    });

    const lastRow = ws.lastRow!.number + 1;
    ws.addRow({
      receiptNo: 'TOTAL',
      total: sales.reduce((s, sale) => s + Number(sale.totalAmount), 0),
    });
    ws.getRow(lastRow).font = { bold: true };

    return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }

  static async generateInventoryExcel(storeId: string): Promise<Buffer> {
    const report = await this.getInventoryReport(storeId);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Inventory');

    ws.columns = [
      { header: 'Product', key: 'product', width: 30 },
      { header: 'SKU', key: 'sku', width: 20 },
      { header: 'Barcode', key: 'barcode', width: 20 },
      { header: 'Warehouse', key: 'warehouse', width: 20 },
      { header: 'Quantity', key: 'quantity', width: 15 },
      { header: 'Min Stock', key: 'minStock', width: 15 },
      { header: 'Cost Price', key: 'cost', width: 15 },
      { header: 'Stock Value', key: 'value', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];

    ws.getRow(1).font = { bold: true };

    report.items.forEach((item) => {
      const row = ws.addRow({
        product: item.product.name,
        sku: item.product.sku,
        barcode: item.product.barcode || '',
        warehouse: item.warehouse.name,
        quantity: item.quantity,
        minStock: item.product.minStock,
        cost: Number(item.product.costPrice),
        value: item.stockValue,
        status: item.isLowStock ? 'LOW STOCK' : 'OK',
      });
      if (item.isLowStock) {
        row.getCell('status').font = { color: { argb: 'FFFF0000' }, bold: true };
      }
    });

    return wb.xlsx.writeBuffer() as unknown as Promise<Buffer>;
  }
}
