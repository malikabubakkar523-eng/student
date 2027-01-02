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
import { computePublicPortalSummary } from '../../utils/publicMetrics.js';

function stripLean(doc) {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  return rest;
}

function stripSettingsLean(doc) {
  if (!doc) return null;
  const { _id, __v, key: _key, ...rest } = doc;
  return rest;
}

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
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const [
      batches,
      announcements,
      forms,
      assignments,
      students,
      submissions,
      formResponses,
      settingsDoc,
      syncState,
    ] = await Promise.all([
      Batch.find({ status: 'active' }).lean(),
      Announcement.find({ status: 'published' }).lean(),
      Form.find(
        {},
        {
          _id: 0,
          id: 1,
          title: 1,
          description: 1,
          batchId: 1,
          batchName: 1,
          status: 1,
          allowMultipleResponses: 1,
          questions: 1,
          createdAt: 1,
          updatedAt: 1,
        }
      ).lean(),
      Assignment.find(
        {},
        {
          _id: 0,
          id: 1,
          title: 1,
          projectName: 1,
          course: 1,
          batchId: 1,
          batchName: 1,
          targetStudentIds: 1,
          projectType: 1,
          startAt: 1,
          deadlineAt: 1,
          presentationAt: 1,
          maxMarks: 1,
          status: 1,
          createdAt: 1,
        }
      ).lean(),
      Student.find({}, { _id: 0, id: 1, batchId: 1, batchName: 1, status: 1 }).lean(),
      Submission.find(
        {},
        {
          _id: 0,
          id: 1,
          assignmentId: 1,
          studentId: 1,
          studentUid: 1,
          version: 1,
          submittedAt: 1,
          isLate: 1,
          marks: 1,
          evaluationStatus: 1,
        }
      ).lean(),
      FormResponse.find({}, { _id: 0, id: 1, formId: 1 }).lean(),
      Settings.findOne({ key: 'global' }).lean(),
      getPortalSyncState(),
    ]);

    const cleanBatches = batches.map(stripLean);
    const summary = computePublicPortalSummary({
      batches: cleanBatches,
      students,
      assignments,
      submissions,
      forms,
      formResponses,
      announcements,
    });

    return sendSuccess(res, {
      batches: cleanBatches,
      announcements: summary.announcements,
      forms: summary.forms,
      assignments: summary.assignments,
      settings: stripSettingsLean(settingsDoc),
      syncVersion: syncState?.version || 0,
      stats: summary.stats,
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
        ? await Student.find({ $or: [{ id: req.user.studentDocId }, { email: req.user.email }] }).lean()
        : await Student.find({ email: req.user.email }).lean()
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
      Batch.find({}).lean(),
      isTeacher ? Student.find({}).lean() : Promise.resolve(studentLookup || []),
      isTeacher ? Assignment.find({}).lean() : Assignment.find({ status: 'published' }).lean(),
      isTeacher
        ? Submission.find({}).lean()
        : Submission.find({
            $or: [
              { studentUid: req.user.uid },
              ...(studentIds.length > 0 ? [{ studentId: { $in: studentIds } }] : []),
            ],
          }).lean(),
      isTeacher ? Announcement.find({}).lean() : Announcement.find({ status: 'published' }).lean(),
      isTeacher ? Form.find({}).lean() : Form.find({ status: 'published' }).lean(),
      isTeacher ? FormResponse.find({}).lean() : FormResponse.find({ respondentEmail: req.user.email }).lean(),
      Session.find({}).lean(),
      Notification.find({}).lean(),
      isTeacher ? StaffAdmin.find({}).lean() : Promise.resolve([]),
      isTeacher
        ? Attendance.find({}).lean()
        : Attendance.find({
            $or: [
              ...(studentIds.length > 0 ? [{ studentId: { $in: studentIds } }] : []),
              { studentEmail: req.user.email },
            ],
          }).lean(),
      Settings.findOne({ key: 'global' }).lean(),
      getPortalSyncState(),
    ]);

    return sendSuccess(res, {
      batches: batches.map(stripLean),
      students: students.map(stripLean),
      assignments: assignments.map(stripLean),
      submissions: submissions.map(stripLean),
      announcements: announcements.map(stripLean),
      forms: forms.map(stripLean),
      formResponses: formResponses.map(stripLean),
      sessions: sessions.map(stripLean),
      notifications: notifications.map(stripLean),
      staffAdmins: staffAdmins.map(stripLean),
      attendance: attendance.map(stripLean),
      settings: stripSettingsLean(settingsDoc),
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
