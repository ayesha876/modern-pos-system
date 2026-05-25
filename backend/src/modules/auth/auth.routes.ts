import { Router } from 'express';
import * as auth from './auth.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { authRateLimiter, strictRateLimiter } from '../../middleware/rateLimiter.middleware';

const router = Router();

// API-01: apply rate limiting to all sensitive auth endpoints
router.post('/register', authRateLimiter, auth.register);
router.post('/login', authRateLimiter, auth.login);
router.post('/refresh-token', authRateLimiter, auth.refreshToken);
router.post('/logout', authenticate, auth.logout);
router.post('/forgot-password', strictRateLimiter, auth.forgotPassword);
router.post('/reset-password', strictRateLimiter, auth.resetPassword);
router.get('/verify-email', auth.verifyEmail);
router.get('/profile', authenticate, auth.getProfile);
router.put('/profile', authenticate, auth.updateProfile);
router.put('/change-password', authenticate, auth.changePassword);

export default router;
