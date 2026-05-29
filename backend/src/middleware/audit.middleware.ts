import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';

export const auditLog = (action: string, entity: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (req.user) {
        let entityId = req.params.id;
        let entityName: string | null = null;

        if (body && typeof body === 'object') {
          const data = (body as Record<string, unknown>).data;
          if (data && typeof data === 'object' && !Array.isArray(data)) {
            const d = data as Record<string, unknown>;
            if (!entityId && 'id' in d) {
              entityId = d.id as string;
            }
            if (typeof d.name === 'string') {
              entityName = d.name;
            } else if (typeof d.firstName === 'string') {
              entityName = [d.firstName, d.lastName].filter(Boolean).join(' ');
            }
          }
        }

        const bodyStr = req.body && typeof req.body === 'object' && !Array.isArray(req.body) && Object.keys(req.body).length > 0
          ? JSON.stringify(req.body).slice(0, 5000)
          : null;

        prisma.auditLog.create({
          data: {
            userId: req.user!.id,
            action,
            entity,
            entityId: entityId || null,
            entityName: entityName || null,
            newValues: bodyStr,
            ipAddress: req.ip || req.socket.remoteAddress,
            userAgent: req.headers['user-agent'],
          },
        }).catch(() => {
          // Never block request due to audit failure
        });
      }
      return originalJson(body);
    };
    next();
  };
};
