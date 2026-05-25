import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';

export const auditLog = (action: string, entity: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Intercept json() to capture the response body and extract the created entityId
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (req.user) {
        // For POST (CREATE) routes, entityId comes from the response body.
        // For PUT/DELETE, it comes from req.params.id.
        let entityId = req.params.id;
        if (!entityId && body && typeof body === 'object') {
          const data = (body as Record<string, unknown>).data;
          if (data && typeof data === 'object' && 'id' in data) {
            entityId = (data as Record<string, unknown>).id as string;
          }
        }

        prisma.auditLog.create({
          data: {
            userId: req.user!.id,
            action,
            entity,
            entityId: entityId || null,
            newValues: req.body ? JSON.stringify(req.body) : null,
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
