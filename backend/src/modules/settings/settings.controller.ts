import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { sendSuccess, paginate } from '../../utils/response';
import { z } from 'zod';

export const getPublicSettings = async (_req: Request, res: Response) => {
  const store = await prisma.store.findFirst({ where: { isActive: true }, orderBy: { isHeadOffice: 'desc' } });
  if (!store) return sendSuccess(res, { storeName: 'POS System' });
  return sendSuccess(res, {
    storeName: store.name,
    storeAddress: [store.address, store.city, store.country].filter(Boolean).join(', ') || null,
    storePhone: store.phone || null,
    storeEmail: store.email || null,
    logoUrl: store.logoUrl || null,
    currency: store.currency,
    timezone: store.timezone,
  });
};

export const getSettings = async (req: Request, res: Response) => {
  const settings = await prisma.setting.findMany({ where: { storeId: req.user!.storeId } });
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  return sendSuccess(res, map);
};

export const updateSettings = async (req: Request, res: Response) => {
  // Frontend sends { settings: {...} }; fall back to flat body for direct API calls
  const updates = (req.body.settings ?? req.body) as Record<string, unknown>;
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
  // BUG-05: validate allowed fields — prevent overwriting code, isHeadOffice, isActive etc.
  const schema = z.object({
    name: z.string().min(1).optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional().nullable(),
    taxNumber: z.string().optional(),
    currency: z.string().optional(),
    timezone: z.string().optional(),
    logoUrl: z.string().url().optional().nullable(),
  });
  const data = schema.parse(req.body);
  const store = await prisma.store.update({ where: { id: req.user!.storeId }, data });
  return sendSuccess(res, store, 'Store updated');
};

export const getAuditLogs = async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1')));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'))));
  const skip = (page - 1) * limit;
  const { search, action, entity } = req.query as Record<string, string>;

  const where: Record<string, unknown> = {
    user: { storeId: req.user!.storeId },
    ...(action && { action }),
    ...(entity && { entity }),
    ...(search && {
      OR: [
        { entityId: { contains: search } },
        { entityName: { contains: search } },
        { user: { firstName: { contains: search } } },
        { user: { lastName: { contains: search } } },
      ],
    }),
  };

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { firstName: true, lastName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  const mapped = logs.map((log) => ({
    ...log,
    changes: (() => {
      const raw = log.changes || log.newValues;
      if (!raw) return {};
      try { return JSON.parse(raw); } catch { return {}; }
    })(),
  }));

  return paginate(res, mapped, total, page, limit);
};
