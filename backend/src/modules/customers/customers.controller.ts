import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { generateCode, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { z } from 'zod';
import ExcelJS from 'exceljs';

const customerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.preprocess(v => v === '' ? null : v, z.string().email().optional().nullable()),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  notes: z.string().optional(),
  creditLimit: z.number({ coerce: true }).min(0).default(0),
});

export const getCustomers = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search, tier } = req.query;

  const where = {
    isActive: true,
    storeId: req.user!.storeId,
    ...(tier && { loyaltyTier: tier as string }),
    ...(search && buildSearchFilter(String(search), ['firstName', 'lastName', 'email', 'phone', 'code'])),
  };

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, code: true, firstName: true, lastName: true,
        email: true, phone: true, loyaltyPoints: true, loyaltyTier: true,
        totalPurchases: true, totalOrders: true, createdAt: true,
      },
    }),
    prisma.customer.count({ where }),
  ]);

  return paginate(res, customers, total, page, limit);
};

export const getCustomerById = async (req: Request, res: Response) => {
  const customer = await prisma.customer.findFirst({
    where: {
      id: req.params.id,
      isActive: true,
      storeId: req.user!.storeId,
    },
    include: {
      loyaltyHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
      sales: {
        where: { status: 'COMPLETED', storeId: req.user!.storeId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true, receiptNo: true, totalAmount: true, createdAt: true,
          _count: { select: { items: true } },
        },
      },
    },
  });
  if (!customer) throw new AppError('Customer not found', 404);
  return sendSuccess(res, customer);
};

export const createCustomer = async (req: Request, res: Response) => {
  const data = customerSchema.parse(req.body);
  const code = generateCode('CUST');

  const customer = await prisma.customer.create({
    data: { ...data, code, storeId: req.user!.storeId, dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined },
  });

  return sendCreated(res, customer);
};

export const updateCustomer = async (req: Request, res: Response) => {
  const exists = await prisma.customer.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!exists) throw new AppError('Customer not found', 404);

  const data = customerSchema.partial().parse(req.body);
  const customer = await prisma.customer.update({ where: { id: req.params.id }, data });

  return sendSuccess(res, customer, 'Customer updated');
};

export const deleteCustomer = async (req: Request, res: Response) => {
  const exists = await prisma.customer.findFirst({
    where: { id: req.params.id, storeId: req.user!.storeId },
  });
  if (!exists) throw new AppError('Customer not found', 404);
  await prisma.customer.update({ where: { id: req.params.id }, data: { isActive: false } });
  return sendSuccess(res, null, 'Customer deleted');
};

export const getCustomerPurchaseHistory = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where: { customerId: req.params.id, status: 'COMPLETED' },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        receiptNo: true,
        totalAmount: true,
        status: true,
        createdAt: true,
        cashier: { select: { firstName: true, lastName: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.sale.count({ where: { customerId: req.params.id, status: 'COMPLETED' } }),
  ]);
  const result = sales.map((s) => ({ ...s, paymentStatus: s.status === 'COMPLETED' ? 'PAID' : 'PENDING' }));
  return paginate(res, result, total, page, limit);
};

export const getLoyaltyHistory = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const [history, total] = await Promise.all([
    prisma.loyaltyHistory.findMany({
      where: { customerId: req.params.id },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.loyaltyHistory.count({ where: { customerId: req.params.id } }),
  ]);
  return paginate(res, history, total, page, limit);
};

export const redeemLoyaltyPoints = async (req: Request, res: Response) => {
  const { points } = z.object({ points: z.number().int().positive() }).parse(req.body);
  const customer = await prisma.customer.findUnique({ where: { id: req.params.id } });
  if (!customer) throw new AppError('Customer not found', 404);
  if (customer.loyaltyPoints < points) throw new AppError('Insufficient loyalty points', 400);

  await prisma.customer.update({
    where: { id: req.params.id },
    data: { loyaltyPoints: { decrement: points } },
  });

  await prisma.loyaltyHistory.create({
    data: {
      customerId: req.params.id,
      points: -points,
      type: 'REDEEMED',
      description: 'Points redeemed at POS',
    },
  });

  return sendSuccess(res, null, 'Points redeemed');
};

// ─── field lookup: case-insensitive ──────────────────────────────────────────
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

export const exportCustomers = async (req: Request, res: Response) => {
  const format = String(req.query.format || 'excel').toLowerCase();

  const customers = await prisma.customer.findMany({
    where: { storeId: req.user!.storeId, isActive: true },
    orderBy: { firstName: 'asc' },
  });

  const rows = customers.map((c) => ({
    Code: c.code,
    'First Name': c.firstName,
    'Last Name': c.lastName,
    Email: c.email ?? '',
    Phone: c.phone ?? '',
    Address: c.address ?? '',
    City: c.city ?? '',
    Country: c.country ?? '',
    'Loyalty Points': c.loyaltyPoints,
    Tier: c.loyaltyTier,
    'Total Purchases': Number(c.totalPurchases),
    'Total Orders': c.totalOrders,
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
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="customers.csv"' });
    return res.send('﻿' + csv);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'POS System';
  const ws = wb.addWorksheet('Customers');
  ws.columns = [
    { header: 'Code', key: 'Code', width: 16 },
    { header: 'First Name', key: 'First Name', width: 18 },
    { header: 'Last Name', key: 'Last Name', width: 18 },
    { header: 'Email', key: 'Email', width: 28 },
    { header: 'Phone', key: 'Phone', width: 18 },
    { header: 'Address', key: 'Address', width: 28 },
    { header: 'City', key: 'City', width: 16 },
    { header: 'Country', key: 'Country', width: 14 },
    { header: 'Loyalty Points', key: 'Loyalty Points', width: 15 },
    { header: 'Tier', key: 'Tier', width: 12 },
    { header: 'Total Purchases', key: 'Total Purchases', width: 16 },
    { header: 'Total Orders', key: 'Total Orders', width: 14 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };
  rows.forEach((r) => ws.addRow(r));

  const buffer = await wb.xlsx.writeBuffer();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="customers.xlsx"',
  });
  return res.send(buffer);
};

export const bulkImportCustomers = async (req: Request, res: Response) => {
  const results: Record<string, string>[] = [];

  if (!req.file) {
    const body = req.body;
    if (!Array.isArray(body) || body.length === 0) throw new AppError('File or JSON array required', 400);
    results.push(...body);
  } else {
    const ext = req.file.originalname?.split('.').pop()?.toLowerCase();

    if (ext === 'json') {
      try {
        const parsed = JSON.parse(req.file.buffer.toString('utf8'));
        results.push(...(Array.isArray(parsed) ? parsed : [parsed]));
      } catch { throw new AppError('Invalid JSON file', 400); }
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
          row.eachCell((cell, col) => { const h = headers[col - 1]; if (h) obj[h] = String(cell.value ?? '').trim(); });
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

  let imported = 0;
  let failed = 0;
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < results.length; i++) {
    const row = results[i];
    const firstName = getF(row, 'First Name', 'firstName', 'first_name', 'Name');
    const lastName = getF(row, 'Last Name', 'lastName', 'last_name') || '-';
    if (!firstName) {
      errors.push({ row: i + 2, error: 'First Name is required' });
      failed++; continue;
    }
    try {
      const email = getF(row, 'Email', 'email');
      await prisma.customer.create({
        data: {
          code: generateCode('CUST'),
          storeId: req.user!.storeId,
          firstName,
          lastName,
          email: email || null,
          phone: getF(row, 'Phone', 'phone') || null,
          address: getF(row, 'Address', 'address') || null,
          city: getF(row, 'City', 'city') || null,
          country: getF(row, 'Country', 'country') || null,
        },
      });
      imported++;
    } catch (err: unknown) {
      errors.push({ row: i + 2, error: err instanceof Error ? err.message : 'Unknown error' });
      failed++;
    }
  }

  return sendSuccess(res, { imported, failed, errors: errors.slice(0, 20) },
    `Import complete. ${imported} imported, ${failed} failed.`);
};
