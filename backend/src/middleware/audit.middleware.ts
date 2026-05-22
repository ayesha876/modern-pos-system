import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';

export const auditLog = (action: string, entity: string) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (req.user) {
      try {
        await prisma.auditLog.create({
          data: {
            userId: req.user.id,
            action,
            entity,
            entityId: req.params.id,
            newValues: req.body ? JSON.parse(JSON.stringify(req.body)) : null,
            ipAddress: req.ip || req.socket.remoteAddress,
            userAgent: req.headers['user-agent'],
          },
        });
      } catch {
        // Never block request due to audit failure
      }
    }
    next();
  };
};
