import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { generateCode, parsePaginationParams, buildSearchFilter } from '../../utils/helpers';
import { z } from 'zod';

const customerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email().optional().nullable(),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  notes: z.string().optional(),
  creditLimit: z.number().min(0).default(0),
});

export const getCustomers = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search, tier } = req.query;

  const where = {
    isActive: true,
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
  const customer = await prisma.customer.findUnique({
    where: { id: req.params.id },
    include: {
      loyaltyHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
      sales: {
        where: { status: 'COMPLETED' },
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
    data: { ...data, code, dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined },
  });

  return sendCreated(res, customer);
};

export const updateCustomer = async (req: Request, res: Response) => {
  const exists = await prisma.customer.findUnique({ where: { id: req.params.id } });
  if (!exists) throw new AppError('Customer not found', 404);

  const data = customerSchema.partial().parse(req.body);
  const customer = await prisma.customer.update({ where: { id: req.params.id }, data });

  return sendSuccess(res, customer, 'Customer updated');
};

export const deleteCustomer = async (req: Request, res: Response) => {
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
      include: {
        items: { include: { product: { select: { name: true } } } },
        payments: true,
      },
    }),
    prisma.sale.count({ where: { customerId: req.params.id, status: 'COMPLETED' } }),
  ]);
  return paginate(res, sales, total, page, limit);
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
