import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/database';
import { sendSuccess, sendCreated, sendError } from '../../utils/response';
import { generateAccessToken, generateRefreshToken } from '../../middleware/auth.middleware';
import { generateToken } from '../../utils/helpers';
import { EmailService } from '../../common/services/email.service';
import { AppError } from '../../middleware/error.middleware';
import { z } from 'zod';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).regex(/(?=.*[A-Z])(?=.*[0-9])/, 'Password must contain uppercase and number'),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF']).optional(),
  storeId: z.string(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const register = async (req: Request, res: Response) => {
  const data = registerSchema.parse(req.body);

  // BUG-13: verify the storeId actually exists before allowing registration
  const storeExists = await prisma.store.findUnique({ where: { id: data.storeId, isActive: true } });
  if (!storeExists) throw new AppError('Invalid store', 400);

  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) throw new AppError('Email already registered', 409);

  const hashed = await bcrypt.hash(data.password, parseInt(process.env.BCRYPT_ROUNDS || '12'));
  const verifyToken = generateToken();

  const isDev = process.env.NODE_ENV !== 'production';
  const user = await prisma.user.create({
    data: {
      ...data,
      password: hashed,
      emailVerifyToken: verifyToken,
      emailVerified: isDev,
      role: data.role || 'CASHIER',
    },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, storeId: true },
  });

  if (!isDev) {
    await EmailService.sendVerificationEmail(user.email, verifyToken, user.firstName);
  }

  return sendCreated(res, user, isDev ? 'Registration successful.' : 'Registration successful. Please verify your email.');
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { email },
    include: { store: { select: { id: true, name: true, code: true, currency: true } } },
  });

  if (!user) {
    throw new AppError('No account found with this email address.', 401);
  }

  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    throw new AppError('Incorrect password. Please try again.', 401);
  }

  if (user.status !== 'ACTIVE') {
    throw new AppError('Your account has been deactivated. Contact your administrator.', 403);
  }
  if (!user.emailVerified) {
    throw new AppError('Please verify your email before signing in.', 403);
  }

  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  const hashedRefresh = await bcrypt.hash(refreshToken, 8);
  const currentTokens: string[] = Array.isArray((user as Record<string, unknown>).refreshTokens)
    ? ((user as Record<string, unknown>).refreshTokens as string[])
    : JSON.parse((user.refreshTokens as string) || '[]');
  currentTokens.push(hashedRefresh);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      lastLoginAt: new Date(),
      refreshTokens: currentTokens.slice(-5) as unknown as string,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'LOGIN',
      entity: 'User',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    },
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return sendSuccess(res, {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      store: user.store,
      avatarUrl: user.avatarUrl,
    },
    accessToken,
  }, 'Login successful');
};

export const refreshToken = async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw new AppError('Refresh token required', 401);

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as jwt.JwtPayload;
  } catch {
    throw new AppError('Invalid refresh token', 401);
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub as string } });
  if (!user || user.status !== 'ACTIVE') throw new AppError('Invalid session', 401);

  const storedTokens: string[] = Array.isArray((user as Record<string, unknown>).refreshTokens)
    ? ((user as Record<string, unknown>).refreshTokens as string[])
    : JSON.parse((user.refreshTokens as string) || '[]');
  let tokenValid = false;
  for (const stored of storedTokens) {
    if (await bcrypt.compare(token, stored)) { tokenValid = true; break; }
  }
  if (!tokenValid) throw new AppError('Invalid session', 401);

  const newAccessToken = generateAccessToken(user.id);
  return sendSuccess(res, { accessToken: newAccessToken }, 'Token refreshed');
};

export const logout = async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken;

  if (req.user && token) {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (user) {
      const allTokens: string[] = Array.isArray((user as Record<string, unknown>).refreshTokens)
        ? ((user as Record<string, unknown>).refreshTokens as string[])
        : JSON.parse((user.refreshTokens as string) || '[]');
      const remaining: string[] = [];
      for (const stored of allTokens) {
        if (!(await bcrypt.compare(token, stored))) remaining.push(stored);
      }
      await prisma.user.update({ where: { id: user.id }, data: { refreshTokens: remaining as unknown as string } });
    }
    await prisma.auditLog.create({
      data: { userId: req.user.id, action: 'LOGOUT', entity: 'User', ipAddress: req.ip },
    });
  }

  res.clearCookie('refreshToken');
  return sendSuccess(res, null, 'Logged out successfully');
};

export const forgotPassword = async (req: Request, res: Response) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });

  if (user) {
    const token = generateToken();
    const expiry = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: { resetPasswordToken: token, resetPasswordExpiry: expiry },
    });

    await EmailService.sendPasswordResetEmail(email, token, user.firstName);
  } else {
    // API-02: add artificial delay to prevent email enumeration via timing oracle
    await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 200));
  }

  return sendSuccess(res, null, 'If email exists, a reset link has been sent');
};

export const resetPassword = async (req: Request, res: Response) => {
  const schema = z.object({
    token: z.string(),
    password: z.string().min(8).regex(/(?=.*[A-Z])(?=.*[0-9])/),
  });
  const { token, password } = schema.parse(req.body);

  const user = await prisma.user.findFirst({
    where: { resetPasswordToken: token, resetPasswordExpiry: { gt: new Date() } },
  });

  if (!user) throw new AppError('Invalid or expired reset token', 400);

  const hashed = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS || '12'));

  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed, resetPasswordToken: null, resetPasswordExpiry: null, refreshTokens: '[]' },
  });

  return sendSuccess(res, null, 'Password reset successfully');
};

export const verifyEmail = async (req: Request, res: Response) => {
  const { token } = z.object({ token: z.string() }).parse(req.query);

  const user = await prisma.user.findFirst({ where: { emailVerifyToken: token } });
  if (!user) throw new AppError('Invalid verification token', 400);

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerifyToken: null },
  });

  return sendSuccess(res, null, 'Email verified successfully');
};

export const getProfile = async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true, email: true, firstName: true, lastName: true,
      phone: true, role: true, avatarUrl: true, lastLoginAt: true,
      store: { select: { id: true, name: true, code: true, currency: true, logoUrl: true } },
    },
  });
  return sendSuccess(res, user);
};

export const updateProfile = async (req: Request, res: Response) => {
  const schema = z.object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    phone: z.string().optional(),
  });
  const data = schema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data,
    select: { id: true, firstName: true, lastName: true, phone: true, email: true, role: true },
  });
  return sendSuccess(res, user, 'Profile updated');
};

export const changePassword = async (req: Request, res: Response) => {
  const schema = z.object({
    currentPassword: z.string(),
    newPassword: z.string().min(8).regex(/(?=.*[A-Z])(?=.*[0-9])/),
  });
  const { currentPassword, newPassword } = schema.parse(req.body);

  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    throw new AppError('Current password is incorrect', 400);
  }

  const hashed = await bcrypt.hash(newPassword, parseInt(process.env.BCRYPT_ROUNDS || '12'));
  await prisma.user.update({ where: { id: user.id }, data: { password: hashed } });

  return sendSuccess(res, null, 'Password changed successfully');
};
