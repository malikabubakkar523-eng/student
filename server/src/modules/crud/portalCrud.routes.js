import { Router } from 'express';
import { requireAuth, requireTeacher } from '../../middlewares/auth.middleware.js';
import { Announcement } from '../../models/Announcement.model.js';
import { Attendance } from '../../models/Attendance.model.js';
import { Assignment } from '../../models/Assignment.model.js';
import { Batch } from '../../models/Batch.model.js';
import { Form } from '../../models/Form.model.js';
import { FormResponse } from '../../models/FormResponse.model.js';
import { Notification } from '../../models/Notification.model.js';
import { Session } from '../../models/Session.model.js';
import { Settings } from '../../models/Settings.model.js';
import { StaffAdmin } from '../../models/StaffAdmin.model.js';
import { Student } from '../../models/Student.model.js';
import { Submission } from '../../models/Submission.model.js';
import { User } from '../../models/User.model.js';
import { AppError } from '../../utils/AppError.js';
import { resolveRequestPortalOrigin } from '../../utils/requestOrigin.js';
import { sendSuccess } from '../../utils/responseHandler.js';
import { createCrudHandlers, makeId } from './crudFactory.js';
import { emitPortalChange } from '../../services/realtime.service.js';
import {
  isSmtpConfigured,
  sendAnnouncementEmail,
  sendAssignmentPublishedEmail,
  sendSubmissionGradedEmail,
} from '../../services/mail.service.js';

// Uses resolveRequestPortalOrigin(req) so email links match the caller's domain or localhost

async function getBatchStudentEmails(batchName) {
  const settings = await Settings.findOne({ key: 'global' });
  if (settings && settings.autoNotifyStudents === false) return [];
  const allActive = await Student.find({ status: 'active' });
  const target = String(batchName || '').trim().toLowerCase();
  const matched =
    !target || target === 'all' || target === 'all batches' || target === 'all classes'
      ? allActive
      : allActive.filter((s) => String(s.batchName || '').trim().toLowerCase() === target);
  return matched.map((s) => s.email).filter(Boolean);
}

const router = Router();

const STUDENT_SELF_EDIT_FIELDS = [
  'fullName',
  'fatherName',
  'whatsapp',
  'gender',
  'city',
  'address',
  'bio',
  'avatarUrl',
  'profileCompleted',
];

const STUDENT_SUBMISSION_FIELDS = [
  'assignmentId',
  'studentId',
  'studentName',
  'projectTitle',
  'projectDescription',
  'githubUrl',
  'liveUrl',
  'comments',
  'attachments',
  'submittedAt',
  'isLate',
  'version',
  'versions',
];

function pickFields(source, allowlist) {
  const out = {};
  for (const key of allowlist) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

function mountTeacherResource(path, Model, prefix, opts = {}) {
  const h = createCrudHandlers(Model, prefix, path.replace(/^\//, ''));
  if (opts.teacherOnlyRead) {
    router.get(path, requireAuth, requireTeacher, h.list);
  } else {
    router.get(path, requireAuth, h.list);
  }
  router.post(path, requireAuth, requireTeacher, h.upsert);
  router.put(`${path}/:id`, requireAuth, requireTeacher, h.upsert);
  router.delete(`${path}/:id`, requireAuth, requireTeacher, h.remove);
}

mountTeacherResource('/batches', Batch, 'batch');
mountTeacherResource('/forms', Form, 'frm');
mountTeacherResource('/sessions', Session, 'ses');

// Staff Admins: full CRUD with User display/cleanup sync
const staffCrud = createCrudHandlers(StaffAdmin, 'staff', 'staff-admins');
router.get('/staff-admins', requireAuth, requireTeacher, staffCrud.list);
router.post('/staff-admins', requireAuth, requireTeacher, staffCrud.upsert);
router.put('/staff-admins/:id', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    const id = req.params.id;
    const saved = await StaffAdmin.findOneAndUpdate(
      { id },
      { ...req.body, id },
      { new: true, upsert: true, runValidators: true }
    );
    if (saved?.email && saved?.fullName) {
      await User.findOneAndUpdate(
        { email: saved.email },
        { $set: { displayName: saved.fullName, updatedAt: new Date().toISOString() } }
      );
    }
    await emitPortalChange({ resource: 'staff-admins', action: 'upsert', id });
    return sendSuccess(res, saved.toJSON());
  } catch (err) {
    return next(err);
  }
});
router.delete('/staff-admins/:id', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    const deleted = await StaffAdmin.findOneAndDelete({ id: req.params.id });
    if (!deleted) return next(new AppError('Staff record not found.', 404));
    if (!deleted.isOwner) {
      await User.findOneAndDelete({ email: deleted.email, role: 'teacher' });
    }
    await emitPortalChange({ resource: 'staff-admins', action: 'delete', id: req.params.id });
    return sendSuccess(res, { id: req.params.id, deleted: true });
  } catch (err) {
    return next(err);
  }
});

// Announcements: email active batch students when transitioning to published
const announcementCrud = createCrudHandlers(Announcement, 'ann', 'announcements');
router.get('/announcements', requireAuth, announcementCrud.list);
const upsertAnnouncementWithMail = async (req, res, next) => {
  try {
    const id = req.params.id || req.body?.id || makeId('ann');
    const prev = await Announcement.findOne({ id });
    const saved = await Announcement.findOneAndUpdate(
      { id },
      { ...req.body, id },
      { new: true, upsert: true, runValidators: true }
    );
    if (isSmtpConfigured() && saved.status === 'published' && prev?.status !== 'published') {
      void getBatchStudentEmails(saved.batchName)
        .then((bcc) =>
          sendAnnouncementEmail({
            bcc,
            title: saved.title,
            body: saved.body,
            batchName: saved.batchName,
            portalUrl: `${resolveRequestPortalOrigin(req)}/signin`,
          })
        )
        .catch(() => {});
    }
    await emitPortalChange({ resource: 'announcements', action: 'upsert', id });
    return sendSuccess(res, saved.toJSON());
  } catch (err) {
    return next(err);
  }
};
router.post('/announcements', requireAuth, requireTeacher, upsertAnnouncementWithMail);
router.put('/announcements/:id', requireAuth, requireTeacher, upsertAnnouncementWithMail);
router.delete('/announcements/:id', requireAuth, requireTeacher, announcementCrud.remove);

// Assignments: students only see published assignments
const assignmentCrud = createCrudHandlers(Assignment, 'asg', 'assignments');
router.get('/assignments', requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === 'teacher' ? {} : { status: 'published' };
    const docs = await Assignment.find(filter);
    return sendSuccess(res, docs.map((d) => d.toJSON()));
  } catch (err) {
    return next(err);
  }
});
const upsertAssignmentWithMail = async (req, res, next) => {
  try {
    const id = req.params.id || req.body?.id || makeId('asg');
    const prev = await Assignment.findOne({ id });
    const saved = await Assignment.findOneAndUpdate(
      { id },
      { ...req.body, id },
      { new: true, upsert: true, runValidators: true }
    );
    if (isSmtpConfigured() && saved.status === 'published' && prev?.status !== 'published') {
      void getBatchStudentEmails(saved.batchName)
        .then((bcc) =>
          sendAssignmentPublishedEmail({
            bcc,
            title: saved.title,
            batchName: saved.batchName,
            deadlineAt: saved.deadlineAt,
            portalUrl: `${resolveRequestPortalOrigin(req)}/signin`,
          })
        )
        .catch(() => {});
    }
    await emitPortalChange({ resource: 'assignments', action: 'upsert', id });
    return sendSuccess(res, saved.toJSON());
  } catch (err) {
    return next(err);
  }
};
router.post('/assignments', requireAuth, requireTeacher, upsertAssignmentWithMail);
router.put('/assignments/:id', requireAuth, requireTeacher, upsertAssignmentWithMail);
router.delete('/assignments/:id', requireAuth, requireTeacher, assignmentCrud.remove);

// Form responses: teachers see all; students see only their own
const formRespCrud = createCrudHandlers(FormResponse, 'fresp', 'form-responses');
router.get('/form-responses', requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === 'teacher' ? {} : { respondentEmail: req.user.email };
    const docs = await FormResponse.find(filter);
    return sendSuccess(res, docs.map((d) => d.toJSON()));
  } catch (err) {
    return next(err);
  }
});
router.post('/form-responses', requireAuth, requireTeacher, formRespCrud.upsert);
router.put('/form-responses/:id', requireAuth, requireTeacher, formRespCrud.upsert);
router.delete('/form-responses/:id', requireAuth, requireTeacher, formRespCrud.remove);

// Students: teachers see/manage all; students see/update only their own non-cohort fields
const studentCrud = createCrudHandlers(Student, 'stu', 'students');
router.get('/students', requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === 'teacher' ? {} : { email: req.user.email };
    const docs = await Student.find(filter);
    return sendSuccess(res, docs.map((d) => d.toJSON()));
  } catch (err) {
    return next(err);
  }
});
router.post('/students', requireAuth, requireTeacher, studentCrud.upsert);
router.delete('/students/:id', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    const deleted = await Student.findOneAndDelete({ id: req.params.id });
    if (!deleted) return next(new AppError('Student not found.', 404));
    await User.findOneAndDelete({ email: deleted.email, role: 'student' });
    await emitPortalChange({ resource: 'students', action: 'delete', id: req.params.id });
    return sendSuccess(res, { id: req.params.id, deleted: true });
  } catch (err) {
    return next(err);
  }
});
router.put('/students/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await Student.findOne({ id: req.params.id });
    if (req.user.role !== 'teacher') {
      if (!existing || existing.email !== req.user.email) {
        return next(new AppError('You can only update your own student profile.', 403));
      }
      const safePatch = pickFields(req.body || {}, STUDENT_SELF_EDIT_FIELDS);
      const updated = await Student.findOneAndUpdate(
        { id: req.params.id },
        { $set: safePatch },
        { new: true }
      );
      await emitPortalChange({ resource: 'students', action: 'upsert', id: req.params.id });
      return sendSuccess(res, updated.toJSON());
    }
    const payload = { ...req.body, id: req.params.id };
    const updated = await Student.findOneAndUpdate({ id: req.params.id }, payload, {
      new: true,
      upsert: true,
    });
    await emitPortalChange({ resource: 'students', action: 'upsert', id: req.params.id });
    return sendSuccess(res, updated.toJSON());
  } catch (err) {
    return next(err);
  }
});

// Submissions: teachers manage all; students can only create/update their own pending submissions
router.get('/submissions', requireAuth, async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role !== 'teacher') {
      const stuDoc = req.user.studentDocId
        ? { id: req.user.studentDocId }
        : await Student.findOne({ email: req.user.email }).select('id').lean();
      filter = {
        $or: [
          { studentUid: req.user.uid },
          ...(stuDoc?.id ? [{ studentId: stuDoc.id }] : []),
        ],
      };
    }
    const docs = await Submission.find(filter);
    return sendSuccess(res, docs.map((d) => d.toJSON()));
  } catch (err) {
    return next(err);
  }
});
const upsertSubmission = async (req, res, next) => {
  try {
    const id = req.params.id || req.body?.id || makeId('sub');
    const existing = await Submission.findOne({ id });

    if (req.user.role !== 'teacher') {
      if (existing && existing.studentUid && existing.studentUid !== req.user.uid) {
        return next(new AppError('Cannot modify another student submission.', 403));
      }
      if (existing && existing.evaluationStatus === 'approved') {
        return next(new AppError('Approved submissions cannot be modified.', 403));
      }
      const assignmentId = existing?.assignmentId || req.body?.assignmentId;
      const targetAssignment = await Assignment.findOne({ id: assignmentId, status: 'published' });
      if (!targetAssignment) {
        return next(new AppError('Cannot submit to an unpublished or missing assignment.', 400));
      }
      const safePayload = {
        ...pickFields(req.body || {}, STUDENT_SUBMISSION_FIELDS),
        id,
        assignmentId,
        studentUid: req.user.uid,
        evaluationStatus: 'pending_review',
        checked: false,
      };
      const saved = await Submission.findOneAndUpdate({ id }, safePayload, { new: true, upsert: true });
      await emitPortalChange({ resource: 'submissions', action: 'upsert', id });
      return sendSuccess(res, saved.toJSON());
    }

    const saved = await Submission.findOneAndUpdate(
      { id },
      { ...req.body, id },
      { new: true, upsert: true }
    );
    const wasEvaluated =
      saved.evaluationStatus !== 'pending_review' &&
      (existing?.evaluationStatus !== saved.evaluationStatus ||
        existing?.marks !== saved.marks ||
        existing?.feedback !== saved.feedback);
    if (isSmtpConfigured() && wasEvaluated) {
      void Student.findOne({ id: saved.studentId })
        .then((stu) => {
          if (!stu?.email) return null;
          return sendSubmissionGradedEmail({
            to: stu.email,
            studentName: stu.fullName || saved.studentName,
            projectTitle: saved.projectTitle,
            evaluationStatus: saved.evaluationStatus,
            marks: saved.marks,
            feedback: saved.feedback,
            portalUrl: `${resolveRequestPortalOrigin(req)}/signin`,
          });
        })
        .catch(() => {});
    }
    await emitPortalChange({ resource: 'submissions', action: 'upsert', id });
    return sendSuccess(res, saved.toJSON());
  } catch (err) {
    return next(err);
  }
};
router.post('/submissions', requireAuth, upsertSubmission);
router.put('/submissions/:id', requireAuth, upsertSubmission);
router.delete('/submissions/:id', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    await Submission.findOneAndDelete({ id: req.params.id });
    await emitPortalChange({ resource: 'submissions', action: 'delete', id: req.params.id });
    return sendSuccess(res, { id: req.params.id, deleted: true });
  } catch (err) {
    return next(err);
  }
});

// Notifications: scoped by role/recipient
router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'teacher'
        ? {}
        : {
            $or: [
              { recipientRole: 'all' },
              { recipientRole: 'student', recipientUid: req.user.uid },
              ...(req.user.studentDocId
                ? [{ recipientRole: 'student', recipientId: req.user.studentDocId }]
                : []),
            ],
          };
    const docs = await Notification.find(filter);
    return sendSuccess(res, docs.map((d) => d.toJSON()));
  } catch (err) {
    return next(err);
  }
});
const upsertNotification = async (req, res, next) => {
  try {
    const id = req.params.id || req.body?.id || makeId('ntf');
    const existing = await Notification.findOne({ id });
    if (req.user.role !== 'teacher' && existing) {
      const updated = await Notification.findOneAndUpdate(
        { id },
        { $set: { read: Boolean(req.body?.read) } },
        { new: true }
      );
      await emitPortalChange({ resource: 'notifications', action: 'upsert', id });
      return sendSuccess(res, updated.toJSON());
    }
    const doc = await Notification.findOneAndUpdate(
      { id },
      { ...req.body, id },
      { new: true, upsert: true }
    );
    await emitPortalChange({ resource: 'notifications', action: 'upsert', id });
    return sendSuccess(res, doc.toJSON());
  } catch (err) {
    return next(err);
  }
};
router.post('/notifications', requireAuth, upsertNotification);
router.put('/notifications/:id', requireAuth, upsertNotification);
router.delete('/notifications/:id', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    await Notification.findOneAndDelete({ id: req.params.id });
    await emitPortalChange({ resource: 'notifications', action: 'delete', id: req.params.id });
    return sendSuccess(res, { id: req.params.id, deleted: true });
  } catch (err) {
    return next(err);
  }
});

// Attendance: teachers view/mark all; students view only their own records
router.get('/attendance', requireAuth, async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'teacher'
        ? {}
        : {
            $or: [
              ...(req.user.studentDocId ? [{ studentId: req.user.studentDocId }] : []),
              { studentEmail: req.user.email },
            ],
          };
    const docs = await Attendance.find(filter);
    return sendSuccess(res, docs.map((d) => d.toJSON()));
  } catch (err) {
    return next(err);
  }
});
router.post('/attendance/bulk', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    if (records.length === 0) {
      return next(new AppError('No attendance records provided.', 400));
    }
    const savedList = [];
    for (const r of records) {
      if (!r.studentId || !r.attendanceDate || !r.batchName) continue;
      const doc = await Attendance.findOneAndUpdate(
        { studentId: r.studentId, attendanceDate: r.attendanceDate },
        {
          id: r.id || makeId('att'),
          studentId: r.studentId,
          studentName: r.studentName || '',
          studentEmail: String(r.studentEmail || '').trim().toLowerCase(),
          batchId: r.batchId || '',
          batchName: r.batchName,
          attendanceDate: r.attendanceDate,
          status: ['present', 'absent', 'leave'].includes(r.status) ? r.status : 'present',
          remarks: String(r.remarks || '').slice(0, 300),
          markedBy: req.user.displayName || req.user.email,
          createdAt: r.createdAt || new Date().toISOString(),
        },
        { new: true, upsert: true }
      );
      savedList.push(doc.toJSON());
    }
    await emitPortalChange({ resource: 'attendance', action: 'bulk', id: String(savedList.length) });
    return sendSuccess(res, savedList);
  } catch (err) {
    return next(err);
  }
});
router.delete('/attendance/:id', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    await Attendance.findOneAndDelete({ id: req.params.id });
    await emitPortalChange({ resource: 'attendance', action: 'delete', id: req.params.id });
    return sendSuccess(res, { id: req.params.id, deleted: true });
  } catch (err) {
    return next(err);
  }
});

// Settings: authenticated read, teacher write
router.get('/settings', requireAuth, async (_req, res, next) => {
  try {
    const doc = await Settings.findOne({ key: 'global' });
    return sendSuccess(res, doc ? doc.toJSON() : null);
  } catch (err) {
    return next(err);
  }
});
router.put('/settings', requireAuth, requireTeacher, async (req, res, next) => {
  try {
    const doc = await Settings.findOneAndUpdate(
      { key: 'global' },
      { ...req.body, key: 'global', updatedAt: new Date().toISOString() },
      { new: true, upsert: true }
    );
    await emitPortalChange({ resource: 'settings', action: 'upsert', id: 'global' });
    return sendSuccess(res, doc.toJSON());
  } catch (err) {
    return next(err);
  }
});

export default router;
