import { Router } from 'express';
import { optionalAuth, requireAuth, requireTeacher } from '../../middlewares/auth.middleware.js';
import {
  getBootstrapPortalData,
  getPublicPortalData,
  getSyncStateHandler,
  restorePortalBackup,
  streamPortalEvents,
  submitPublicForm,
} from './portal.controller.js';

const router = Router();

router.get('/public', getPublicPortalData);
router.get('/bootstrap', requireAuth, getBootstrapPortalData);
router.get('/sync-state', requireAuth, getSyncStateHandler);
router.get('/events', requireAuth, streamPortalEvents);
router.post('/forms/:formId/submit', optionalAuth, submitPublicForm);
router.post('/restore', requireAuth, requireTeacher, restorePortalBackup);

export default router;
