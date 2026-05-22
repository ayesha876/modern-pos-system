import { Router } from 'express';
import * as auth from './auth.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { authRateLimiter } from '../../middleware/rateLimiter.middleware';

const router = Router();

router.post('/register', auth.register);
router.post('/login', authRateLimiter, auth.login);
router.post('/refresh-token', auth.refreshToken);
router.post('/logout', authenticate, auth.logout);
router.post('/forgot-password', auth.forgotPassword);
router.post('/reset-password', auth.resetPassword);
router.get('/verify-email', auth.verifyEmail);
router.get('/profile', authenticate, auth.getProfile);
router.put('/profile', authenticate, auth.updateProfile);
router.put('/change-password', authenticate, auth.changePassword);

export default router;
