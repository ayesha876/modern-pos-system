import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, paginate } from '../../utils/response';
import { AppError } from '../../middleware/error.middleware';
import { parsePaginationParams } from '../../utils/helpers';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const createUserSchema = z.object({
  email: z.string().email(),
  // API-09: enforce same password complexity as /auth/register
  password: z.string().min(8).regex(/(?=.*[A-Z])(?=.*[0-9])/, 'Password must contain at least one uppercase letter and one number'),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF']),
  phone: z.string().optional(),
});

export const getUsers = async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationParams(req.query);
  const { search } = req.query as { search?: string };

  // BUG-11: implement search filter
  const where: Record<string, unknown> = { storeId: req.user!.storeId };
  if (search?.trim()) {
    where.OR = [
      { firstName: { contains: search.trim() } },
      { lastName: { contains: search.trim() } },
      { email: { contains: search.trim() } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      select: { id: true, email: true, firstName: true, lastName: true, role: true, status: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count({ where }),
  ]);
  const mapped = users.map((u) => ({ ...u, isActive: u.status === 'ACTIVE' }));
  return paginate(res, mapped, total, page, limit);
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
  const target = await prisma.user.findFirst({ where: { id: req.params.id, storeId: req.user!.storeId } });
  if (!target) throw new AppError('User not found', 404);
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { status }, select: { id: true, status: true } });
  return sendSuccess(res, user);
};

export const updateUserRole = async (req: Request, res: Response) => {
  const { role } = z.object({ role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF']) }).parse(req.body);
  const target = await prisma.user.findFirst({ where: { id: req.params.id, storeId: req.user!.storeId } });
  if (!target) throw new AppError('User not found', 404);
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { role }, select: { id: true, role: true } });
  return sendSuccess(res, user);
};

export const updateUser = async (req: Request, res: Response) => {
  // API-08: verify user belongs to this store
  const target = await prisma.user.findFirst({ where: { id: req.params.id, storeId: req.user!.storeId } });
  if (!target) throw new AppError('User not found', 404);

  const data = z.object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF']).optional(),
    isActive: z.boolean().optional(),
  }).parse(req.body);

  const updateData: Record<string, unknown> = {};
  if (data.firstName !== undefined) updateData.firstName = data.firstName;
  if (data.lastName !== undefined) updateData.lastName = data.lastName;
  if (data.role !== undefined) updateData.role = data.role;
  if (data.isActive !== undefined) updateData.status = data.isActive ? 'ACTIVE' : 'INACTIVE';

  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: updateData,
    select: { id: true, firstName: true, lastName: true, role: true, status: true },
  });
  return sendSuccess(res, { ...user, isActive: user.status === 'ACTIVE' });
};

export const resetUserPassword = async (req: Request, res: Response) => {
  const { newPassword } = z.object({
    newPassword: z.string().min(8).regex(/(?=.*[A-Z])(?=.*[0-9])/, 'Password must contain uppercase and number'),
  }).parse(req.body);
  // API-08: verify store ownership
  const target = await prisma.user.findFirst({ where: { id: req.params.id, storeId: req.user!.storeId } });
  if (!target) throw new AppError('User not found', 404);
  const hashed = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({ where: { id: req.params.id }, data: { password: hashed } });
  return sendSuccess(res, null, 'Password reset successfully');
};

export const deleteUser = async (req: Request, res: Response) => {
  // API-07: prevent self-deletion
  if (req.params.id === req.user!.id) throw new AppError('You cannot delete your own account', 400);
  // API-08: verify user belongs to this store
  const target = await prisma.user.findFirst({ where: { id: req.params.id, storeId: req.user!.storeId } });
  if (!target) throw new AppError('User not found', 404);
  await prisma.user.delete({ where: { id: req.params.id } });
  return sendSuccess(res, null, 'User deleted');
};
