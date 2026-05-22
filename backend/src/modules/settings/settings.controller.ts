import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess } from '../../utils/response';

export const getSettings = async (req: Request, res: Response) => {
  const settings = await prisma.setting.findMany({ where: { storeId: req.user!.storeId } });
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  return sendSuccess(res, map);
};

export const updateSettings = async (req: Request, res: Response) => {
  const updates = req.body as Record<string, unknown>;
  for (const [key, value] of Object.entries(updates)) {
    await prisma.setting.upsert({
      where: { storeId_key: { storeId: req.user!.storeId, key } },
      update: { value: value as any },
      create: { storeId: req.user!.storeId, key, value: value as any },
    });
  }
  return sendSuccess(res, null, 'Settings saved');
};

export const getStore = async (req: Request, res: Response) => {
  const store = await prisma.store.findUnique({ where: { id: req.user!.storeId } });
  return sendSuccess(res, store);
};

export const updateStore = async (req: Request, res: Response) => {
  const store = await prisma.store.update({ where: { id: req.user!.storeId }, data: req.body });
  return sendSuccess(res, store, 'Store updated');
};

export const getAuditLogs = async (req: Request, res: Response) => {
  const logs = await prisma.auditLog.findMany({
    where: { user: { storeId: req.user!.storeId } },
    include: { user: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return sendSuccess(res, logs);
};
