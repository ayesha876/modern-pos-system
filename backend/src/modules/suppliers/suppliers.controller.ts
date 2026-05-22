import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { generateCode, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { AppError } from '../../middleware/error.middleware';
import { z } from 'zod';

const supplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  taxNumber: z.string().optional(),
  paymentTerms: z.string().default('NET_30'),
  creditLimit: z.number().min(0).default(0),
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
