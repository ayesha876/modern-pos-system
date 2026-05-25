import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { generateCode, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { AppError } from '../../middleware/error.middleware';
import ExcelJS from 'exceljs';
import { z } from 'zod';

const supplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  email: z.preprocess(v => v === '' ? undefined : v, z.string().email().optional()),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  taxNumber: z.string().optional(),
  paymentTerms: z.string().default('NET_30'),
  creditLimit: z.number({ coerce: true }).min(0).default(0),
  notes: z.string().optional(),
});

export const getSuppliers = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search } = req.query;
  const where = {
    isActive: true,
    ...(search && buildSearchFilter(String(search), ['name', 'contactPerson', 'phone', 'code'])),
  };
  const [suppliers, total] = await Promise.all([
    prisma.supplier.findMany({ where, skip, take: limit, orderBy: { name: 'asc' } }),
    prisma.supplier.count({ where }),
  ]);
  return paginate(res, suppliers, total, page, limit);
};

export const getSupplierById = async (req: Request, res: Response) => {
  const supplier = await prisma.supplier.findUnique({
    where: { id: req.params.id },
    include: {
      purchaseOrders: { orderBy: { createdAt: 'desc' }, take: 10 },
      payments: { orderBy: { paidAt: 'desc' }, take: 10 },
    },
  });
  if (!supplier) throw new AppError('Supplier not found', 404);
  return sendSuccess(res, supplier);
};

export const createSupplier = async (req: Request, res: Response) => {
  const data = supplierSchema.parse(req.body);
  const supplier = await prisma.supplier.create({ data: { ...data, code: generateCode('SUPP') } });
  return sendCreated(res, supplier);
};

export const updateSupplier = async (req: Request, res: Response) => {
  const data = supplierSchema.partial().parse(req.body);
  const supplier = await prisma.supplier.update({ where: { id: req.params.id }, data });
  return sendSuccess(res, supplier);
};

export const deleteSupplier = async (req: Request, res: Response) => {
  await prisma.supplier.update({ where: { id: req.params.id }, data: { isActive: false } });
  return sendSuccess(res, null, 'Supplier deleted');
};

export const exportSuppliers = async (req: Request, res: Response) => {
  const format = String(req.query.format || 'excel').toLowerCase();

  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });

  const rows = suppliers.map((s) => ({
    Code: s.code,
    Name: s.name,
    'Contact Person': s.contactPerson ?? '',
    Email: s.email ?? '',
    Phone: s.phone ?? '',
    Website: s.website ?? '',
    Address: s.address ?? '',
    City: s.city ?? '',
    Country: s.country ?? '',
    'Tax Number': s.taxNumber ?? '',
    'Payment Terms': s.paymentTerms,
    'Credit Limit': Number(s.creditLimit),
    'Outstanding Balance': Number(s.outstandingBalance),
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
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="suppliers.csv"' });
    return res.send('﻿' + csv);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'POS System';
  const ws = wb.addWorksheet('Suppliers');
  ws.columns = [
    { header: 'Code', key: 'Code', width: 14 },
    { header: 'Name', key: 'Name', width: 28 },
    { header: 'Contact Person', key: 'Contact Person', width: 20 },
    { header: 'Email', key: 'Email', width: 26 },
    { header: 'Phone', key: 'Phone', width: 16 },
    { header: 'Website', key: 'Website', width: 24 },
    { header: 'Address', key: 'Address', width: 28 },
    { header: 'City', key: 'City', width: 16 },
    { header: 'Country', key: 'Country', width: 14 },
    { header: 'Tax Number', key: 'Tax Number', width: 16 },
    { header: 'Payment Terms', key: 'Payment Terms', width: 16 },
    { header: 'Credit Limit', key: 'Credit Limit', width: 14 },
    { header: 'Outstanding Balance', key: 'Outstanding Balance', width: 20 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
  rows.forEach((r) => ws.addRow(r));

  const buffer = await wb.xlsx.writeBuffer();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="suppliers.xlsx"',
  });
  return res.send(buffer);
};
