import { Router } from 'express';
import { requireAuth, requireTeacher } from '../../middlewares/auth.middleware.js';
import { authRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import {
  adminLogin,
  adminResetPassword,
  changePassword,
  confirmPasswordReset,
  forgotPassword,
  getMe,
  login,
  provisionUser,
} from './auth.controller.js';

const router = Router();

router.post('/login', authRateLimiter, login);
router.post('/admin-login', authRateLimiter, adminLogin);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/confirm-reset', authRateLimiter, confirmPasswordReset);
router.get('/me', requireAuth, getMe);
router.post('/change-password', requireAuth, changePassword);
router.post('/reset-password', requireAuth, requireTeacher, adminResetPassword);
router.post('/provision-user', requireAuth, requireTeacher, provisionUser);

export default router;
