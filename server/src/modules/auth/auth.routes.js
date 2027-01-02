import { Router } from 'express';
import { requireAuth, requireTeacher } from '../../middlewares/auth.middleware.js';
import { authRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import {
  adminLogin,
  adminResetPassword,
  changePassword,
  confirmPasswordReset,
  disableTwoFactorPin,
  forgotPassword,
  getMe,
  listSessions,
  login,
  loginWithTwoFactorPin,
  logoutSession,
  provisionUser,
  resetPasswordWithTwoFactorPin,
  revokeOtherSessions,
  revokeSession,
  setupTwoFactorPin,
  verifyTwoFactorLogin,
} from './auth.controller.js';

const router = Router();

router.post('/login', authRateLimiter, login);
router.post('/admin-login', authRateLimiter, adminLogin);
router.post('/2fa/verify-login', authRateLimiter, verifyTwoFactorLogin);
router.post('/2fa/login', authRateLimiter, loginWithTwoFactorPin);
router.post('/2fa/reset-password', authRateLimiter, resetPasswordWithTwoFactorPin);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/confirm-reset', authRateLimiter, confirmPasswordReset);
router.get('/me', requireAuth, getMe);
router.post('/logout', requireAuth, logoutSession);
router.get('/sessions', requireAuth, listSessions);
router.post('/sessions/revoke-others', requireAuth, revokeOtherSessions);
router.delete('/sessions/:sid', requireAuth, revokeSession);
router.post('/2fa/setup', requireAuth, setupTwoFactorPin);
router.post('/2fa/disable', requireAuth, disableTwoFactorPin);
router.post('/change-password', requireAuth, changePassword);
router.post('/reset-password', requireAuth, requireTeacher, adminResetPassword);
router.post('/provision-user', requireAuth, requireTeacher, provisionUser);

export default router;
