import { Router } from 'express';
import { optionalAuth, requireAuth, requireTeacher } from '../../middlewares/auth.middleware.js';
import {
  getBootstrapPortalData,
  getPublicPortalData,
  restorePortalBackup,
  submitPublicForm,
} from './portal.controller.js';

const router = Router();

router.get('/public', getPublicPortalData);
router.get('/bootstrap', requireAuth, getBootstrapPortalData);
router.post('/forms/:formId/submit', optionalAuth, submitPublicForm);
router.post('/restore', requireAuth, requireTeacher, restorePortalBackup);

export default router;
