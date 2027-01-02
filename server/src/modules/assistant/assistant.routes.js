import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { streamStudentAssistantChat } from './assistant.controller.js';

const router = Router();

const assistantRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.uid || ipKeyGenerator(req.ip || '127.0.0.1'),
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    error: 'Too many AI messages in a short time. Please wait a minute before sending another.',
  },
});

router.post('/chat', requireAuth, assistantRateLimiter, streamStudentAssistantChat);

export default router;
