import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { parsePaginationParams } from '../../utils/helpers';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string(),
  lastName: z.string(),
  role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF']),
  phone: z.string().optional(),
});

export const getUsers = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where: { storeId: req.user!.storeId },
      skip,
      take: limit,
      select: { id: true, email: true, firstName: true, lastName: true, role: true, status: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count({ where: { storeId: req.user!.storeId } }),
  ]);
  return paginate(res, users, total, page, limit);
};

export const createUser = async (req: Request, res: Response) => {
  const data = createUserSchema.parse(req.body);
  const hashed = await bcrypt.hash(data.password, 12);
  const user = await prisma.user.create({
    data: { ...data, password: hashed, storeId: req.user!.storeId, emailVerified: true },
    select: { id: true, email: true, firstName: true, lastName: true, role: true },
  });
  return sendCreated(res, user);
};

export const updateUserStatus = async (req: Request, res: Response) => {
  const { status } = z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']) }).parse(req.body);
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { status }, select: { id: true, status: true } });
  return sendSuccess(res, user);
};

export const updateUserRole = async (req: Request, res: Response) => {
  const { role } = z.object({ role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF']) }).parse(req.body);
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { role }, select: { id: true, role: true } });
  return sendSuccess(res, user);
};
