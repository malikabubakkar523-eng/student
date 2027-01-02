import { z } from 'zod';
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
import { AppError } from '../../utils/AppError.js';
import { sendSuccess } from '../../utils/responseHandler.js';
import { makeId } from '../crud/crudFactory.js';
import {
  emitPortalChange,
  getPortalSyncState,
  subscribeSseClient,
} from '../../services/realtime.service.js';

export async function getSyncStateHandler(_req, res, next) {
  try {
    const state = await getPortalSyncState();
    return sendSuccess(res, state);
  } catch (err) {
    return next(err);
  }
}

export function streamPortalEvents(req, res) {
  subscribeSseClient(req, res);
}

export async function getPublicPortalData(_req, res, next) {
  try {
    const [batches, announcements, forms, settingsDoc, assignmentsCount, studentsCount] =
      await Promise.all([
        Batch.find({ status: 'active' }),
        Announcement.find({ status: 'published' }),
        Form.find({ status: 'published' }),
        Settings.findOne({ key: 'global' }),
        Assignment.countDocuments({ status: 'published' }),
        Student.countDocuments({ status: 'active' }),
      ]);

    return sendSuccess(res, {
      batches: batches.map((b) => b.toJSON()),
      announcements: announcements.map((a) => a.toJSON()),
      forms: forms.map((f) => f.toJSON()),
      settings: settingsDoc ? settingsDoc.toJSON() : null,
      stats: {
        assignmentsCount,
        studentsCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBootstrapPortalData(req, res, next) {
  try {
    const isTeacher = req.user.role === 'teacher';
    const studentLookup = !isTeacher
      ? req.user.studentDocId
        ? await Student.find({ $or: [{ id: req.user.studentDocId }, { email: req.user.email }] })
        : await Student.find({ email: req.user.email })
      : null;
    const studentIds = !isTeacher
      ? Array.from(
          new Set([
            ...(req.user.studentDocId ? [req.user.studentDocId] : []),
            ...(studentLookup || []).map((s) => s.id).filter(Boolean),
          ])
        )
      : [];
    const [
      batches,
      students,
      assignments,
      submissions,
      announcements,
      forms,
      formResponses,
      sessions,
      notifications,
      staffAdmins,
      attendance,
      settingsDoc,
      syncState,
    ] = await Promise.all([
      Batch.find({}),
      isTeacher ? Student.find({}) : Promise.resolve(studentLookup || []),
      isTeacher ? Assignment.find({}) : Assignment.find({ status: 'published' }),
      isTeacher
        ? Submission.find({})
        : Submission.find({
            $or: [
              { studentUid: req.user.uid },
              ...(studentIds.length > 0 ? [{ studentId: { $in: studentIds } }] : []),
            ],
          }),
      isTeacher ? Announcement.find({}) : Announcement.find({ status: 'published' }),
      isTeacher ? Form.find({}) : Form.find({ status: 'published' }),
      isTeacher ? FormResponse.find({}) : FormResponse.find({ respondentEmail: req.user.email }),
      Session.find({}),
      Notification.find({}),
      isTeacher ? StaffAdmin.find({}) : Promise.resolve([]),
      isTeacher
        ? Attendance.find({})
        : Attendance.find({
            $or: [
              ...(studentIds.length > 0 ? [{ studentId: { $in: studentIds } }] : []),
              { studentEmail: req.user.email },
            ],
          }),
      Settings.findOne({ key: 'global' }),
      getPortalSyncState(),
    ]);

    return sendSuccess(res, {
      batches: batches.map((d) => d.toJSON()),
      students: students.map((d) => d.toJSON()),
      assignments: assignments.map((d) => d.toJSON()),
      submissions: submissions.map((d) => d.toJSON()),
      announcements: announcements.map((d) => d.toJSON()),
      forms: forms.map((d) => d.toJSON()),
      formResponses: formResponses.map((d) => d.toJSON()),
      sessions: sessions.map((d) => d.toJSON()),
      notifications: notifications.map((d) => d.toJSON()),
      staffAdmins: staffAdmins.map((d) => d.toJSON()),
      attendance: attendance.map((d) => d.toJSON()),
      settings: settingsDoc ? settingsDoc.toJSON() : null,
      syncVersion: syncState.version,
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitPublicForm(req, res, next) {
  try {
    const { formId } = req.params;
    const form = await Form.findOne({ id: formId, status: 'published' });
    if (!form) {
      throw new AppError('Form not found or no longer accepting responses.', 404);
    }

    const payload = {
      id: req.body?.id || makeId('fresp'),
      formId,
      respondentUid: req.user?.uid || req.body?.respondentUid || '',
      respondentName: String(req.body?.respondentName || 'Anonymous Student').trim(),
      respondentEmail: String(req.body?.respondentEmail || req.user?.email || '').trim().toLowerCase(),
      studentId: String(req.body?.studentId || '').trim(),
      answers: req.body?.answers || {},
      submittedAt: new Date().toISOString(),
    };

    const saved = await FormResponse.create(payload);
    await emitPortalChange({ resource: 'form-responses', action: 'upsert', id: saved.id });
    return sendSuccess(res, saved.toJSON(), 201);
  } catch (err) {
    return next(err);
  }
}

const restoreBackupSchema = z.object({
  batches: z.array(z.record(z.any())).optional(),
  students: z.array(z.record(z.any())).optional(),
  assignments: z.array(z.record(z.any())).optional(),
  submissions: z.array(z.record(z.any())).optional(),
  announcements: z.array(z.record(z.any())).optional(),
  forms: z.array(z.record(z.any())).optional(),
  formResponses: z.array(z.record(z.any())).optional(),
  sessions: z.array(z.record(z.any())).optional(),
  notifications: z.array(z.record(z.any())).optional(),
  staffAdmins: z.array(z.record(z.any())).optional(),
  attendance: z.array(z.record(z.any())).optional(),
  settings: z.record(z.any()).optional(),
});

export async function restorePortalBackup(req, res, next) {
  try {
    const parsed = restoreBackupSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Invalid backup payload structure.', 400);
    }
    const data = parsed.data;
    const replaceCollection = async (Model, items) => {
      if (!Array.isArray(items)) return;
      await Model.deleteMany({});
      if (items.length > 0) {
        await Model.insertMany(items);
      }
    };

    await Promise.all([
      replaceCollection(Batch, data.batches),
      replaceCollection(Student, data.students),
      replaceCollection(Assignment, data.assignments),
      replaceCollection(Submission, data.submissions),
      replaceCollection(Announcement, data.announcements),
      replaceCollection(Form, data.forms),
      replaceCollection(FormResponse, data.formResponses),
      replaceCollection(Session, data.sessions),
      replaceCollection(Notification, data.notifications),
      replaceCollection(StaffAdmin, data.staffAdmins),
      replaceCollection(Attendance, data.attendance),
    ]);

    if (data.settings) {
      await Settings.findOneAndUpdate(
        { key: 'global' },
        { ...data.settings, key: 'global', updatedAt: new Date().toISOString() },
        { upsert: true }
      );
    }

    await emitPortalChange({ resource: 'portal', action: 'restore', id: 'backup' });
    return sendSuccess(res, { restored: true });
  } catch (err) {
    return next(err);
  }
}
