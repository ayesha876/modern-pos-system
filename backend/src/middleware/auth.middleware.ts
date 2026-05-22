import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { sendError } from '../utils/response';
export type UserRole = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'INVENTORY_STAFF';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  storeId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return sendError(res, 'Authentication required', 401);
    }

    const token = header.split(' ')[1];
    const secret = process.env.JWT_ACCESS_SECRET!;

    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(token, secret) as jwt.JwtPayload;
    } catch {
      return sendError(res, 'Invalid or expired token', 401);
    }

    const user = await prisma.user.findFirst({
      where: { id: payload.sub as string, status: 'ACTIVE' },
      select: { id: true, email: true, role: true, storeId: true, status: true },
    });

    if (!user) return sendError(res, 'User not found or inactive', 401);

    req.user = { id: user.id, email: user.email, role: user.role as UserRole, storeId: user.storeId };
    next();
  } catch (err) {
    next(err);
  }
};

export const authorize = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return sendError(res, 'Not authenticated', 401);
    if (!roles.includes(req.user.role)) {
      return sendError(res, 'Insufficient permissions', 403);
    }
    next();
  };
};

export const generateAccessToken = (userId: string): string =>
  jwt.sign({ sub: userId }, process.env.JWT_ACCESS_SECRET!, {
    expiresIn: (process.env.JWT_ACCESS_EXPIRES || '15m') as `${number}${'s' | 'm' | 'h' | 'd'}`,
  });

export const generateRefreshToken = (userId: string): string =>
  jwt.sign({ sub: userId }, process.env.JWT_REFRESH_SECRET!, {
    expiresIn: (process.env.JWT_REFRESH_EXPIRES || '7d') as `${number}${'s' | 'm' | 'h' | 'd'}`,
  });
