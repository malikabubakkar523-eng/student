import { z } from 'zod';
import type {
  Announcement,
  Assignment,
  Batch,
  CampusSession,
  FormDefinition,
  FormResponse,
  NotificationItem,
  StudentProfile,
  Submission,
  WorkspaceSettings,
} from '../types/academic';
import { matchesStudentClassScope, stripUndefined } from './academicLogic';

export const ADMIN_AUTOBACKUP_STORAGE_KEY = 'smit_edu_admin_autobackup_v1';
export const STUDENT_AUTOBACKUP_STORAGE_KEY = 'smit_edu_student_autobackup_v1';
export const MAX_BACKUP_JSON_BYTES = 5 * 1024 * 1024;
export const MAX_AUTOBACKUP_SNAPSHOTS = 3;

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export interface BackupCounts {
  batches: number;
  students: number;
  assignments: number;
  submissions: number;
  announcements: number;
  forms: number;
  formResponses: number;
  sessions: number;
}

export interface AdminBackupPayload {
  kind: 'smit_edu_admin_backup';
  version: 1;
  createdAt: string;
  createdByEmail: string;
  campusName: string;
  counts: BackupCounts;
  data: {
    batches: Batch[];
    students: StudentProfile[];
    assignments: Assignment[];
    submissions: Submission[];
    announcements: Announcement[];
    forms: FormDefinition[];
    formResponses: FormResponse[];
    sessions: CampusSession[];
    notifications: NotificationItem[];
    settings: WorkspaceSettings;
  };
}

export interface StudentBackupPayload {
  kind: 'smit_edu_student_backup';
  version: 1;
  createdAt: string;
  studentEmail: string;
  studentName: string;
  studentId: string;
  batchName: string;
  counts: {
    assignments: number;
    submissions: number;
    announcements: number;
    forms: number;
    formResponses: number;
    sessions: number;
  };
  data: {
    profile: StudentProfile | null;
    batch: Batch | null;
    assignments: Assignment[];
    submissions: Submission[];
    announcements: Announcement[];
    forms: FormDefinition[];
    formResponses: FormResponse[];
    sessions: CampusSession[];
  };
}

export interface AutoBackupRecord<T> {
  id: string;
  createdAt: string;
  summary: string;
  payload: T;
}

function sanitizeJsonValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(sanitizeJsonValue);
  }
  if (val !== null && typeof val === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(val as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizeJsonValue(item);
    }
    return clean;
  }
  return val;
}

function compactDataUri(val?: string): string | undefined {
  if (!val) return undefined;
  return val.startsWith('data:') ? undefined : val;
}

export function compactAdminBackupForLocalStorage(
  backup: AdminBackupPayload
): AdminBackupPayload {
  return {
    ...backup,
    data: {
      ...backup.data,
      students: backup.data.students.map((s) => ({
        ...s,
        avatarUrl: compactDataUri(s.avatarUrl),
      })),
      announcements: backup.data.announcements.map((a) => ({
        ...a,
        imageUrl: compactDataUri(a.imageUrl),
        attachments: a.attachments?.map((att) =>
          att.url?.startsWith('data:') ? { ...att, url: '' } : att
        ),
      })),
      forms: backup.data.forms.map((f) => ({
        ...f,
        bannerUrl: compactDataUri(f.bannerUrl),
        questions: f.questions.map((q) => ({
          ...q,
          imageUrl: compactDataUri(q.imageUrl),
        })),
      })),
    },
  };
}

export function compactStudentBackupForLocalStorage(
  backup: StudentBackupPayload
): StudentBackupPayload {
  return {
    ...backup,
    data: {
      ...backup.data,
      profile: backup.data.profile
        ? { ...backup.data.profile, avatarUrl: compactDataUri(backup.data.profile.avatarUrl) }
        : null,
      announcements: backup.data.announcements.map((a) => ({
        ...a,
        imageUrl: compactDataUri(a.imageUrl),
        attachments: a.attachments?.map((att) =>
          att.url?.startsWith('data:') ? { ...att, url: '' } : att
        ),
      })),
      forms: backup.data.forms.map((f) => ({
        ...f,
        bannerUrl: compactDataUri(f.bannerUrl),
        questions: f.questions.map((q) => ({
          ...q,
          imageUrl: compactDataUri(q.imageUrl),
        })),
      })),
    },
  };
}

export function createAdminBackupPayload(params: {
  createdByEmail: string;
  batches: Batch[];
  students: StudentProfile[];
  assignments: Assignment[];
  submissions: Submission[];
  announcements: Announcement[];
  forms: FormDefinition[];
  formResponses: FormResponse[];
  sessions: CampusSession[];
  notifications: NotificationItem[];
  settings: WorkspaceSettings;
  createdAt?: string;
}): AdminBackupPayload {
  const cleanBatches = params.batches.map((b) => stripUndefined(b));
  const cleanStudents = params.students.map((s) => stripUndefined(s));
  const cleanAssignments = params.assignments.map((a) => stripUndefined(a));
  const cleanSubmissions = params.submissions.map((s) => stripUndefined(s));
  const cleanAnnouncements = params.announcements.map((a) => stripUndefined(a));
  const cleanForms = params.forms.map((f) => stripUndefined(f));
  const cleanResponses = params.formResponses.map((r) => stripUndefined(r));
  const cleanSessions = params.sessions.map((s) => stripUndefined(s));
  const cleanNotifications = params.notifications.slice(0, 200).map((n) => stripUndefined(n));
  const cleanSettings = stripUndefined(params.settings);

  return {
    kind: 'smit_edu_admin_backup',
    version: 1,
    createdAt: params.createdAt || new Date().toISOString(),
    createdByEmail: params.createdByEmail || 'admin',
    campusName: cleanSettings.campusName || 'SMIT Edu',
    counts: {
      batches: cleanBatches.length,
      students: cleanStudents.length,
      assignments: cleanAssignments.length,
      submissions: cleanSubmissions.length,
      announcements: cleanAnnouncements.length,
      forms: cleanForms.length,
      formResponses: cleanResponses.length,
      sessions: cleanSessions.length,
    },
    data: {
      batches: cleanBatches,
      students: cleanStudents,
      assignments: cleanAssignments,
      submissions: cleanSubmissions,
      announcements: cleanAnnouncements,
      forms: cleanForms,
      formResponses: cleanResponses,
      sessions: cleanSessions,
      notifications: cleanNotifications,
      settings: cleanSettings,
    },
  };
}

export function createStudentBackupPayload(params: {
  studentProfile: StudentProfile | null;
  accountUid?: string;
  accountEmail?: string;
  accountName?: string;
  batches: Batch[];
  assignments: Assignment[];
  submissions: Submission[];
  announcements: Announcement[];
  forms: FormDefinition[];
  formResponses: FormResponse[];
  sessions: CampusSession[];
  createdAt?: string;
}): StudentBackupPayload {
  const profile = params.studentProfile;
  const emailLower = (profile?.email || params.accountEmail || '').trim().toLowerCase();
  const uid = profile?.uid || params.accountUid || '';
  const profileId = profile?.id || '';

  const myBatch = profile
    ? params.batches.find(
        (b) =>
          b.id === profile.batchId ||
          b.name.trim().toLowerCase() === profile.batchName.trim().toLowerCase()
      ) || null
    : null;

  const myAssignments = params.assignments
    .filter((a) => a.status === 'published' && matchesStudentClassScope(a, profile))
    .map((a) => stripUndefined(a));

  const mySubmissions = params.submissions
    .filter(
      (s) =>
        (Boolean(profileId) && s.studentId === profileId) ||
        (Boolean(uid) && s.studentUid === uid)
    )
    .map((s) => stripUndefined(s));

  const myAnnouncements = params.announcements
    .filter((a) => a.status === 'published' && matchesStudentClassScope(a, profile))
    .map((a) => stripUndefined(a));

  const myForms = params.forms
    .filter((f) => f.status === 'published' && matchesStudentClassScope(f, profile))
    .map((f) => stripUndefined(f));

  const myFormResponses = params.formResponses
    .filter(
      (r) =>
        (Boolean(uid) && r.respondentUid === uid) ||
        (Boolean(emailLower) && r.respondentEmail.trim().toLowerCase() === emailLower) ||
        (Boolean(profileId) && r.studentId === profileId)
    )
    .map((r) => stripUndefined(r));

  const mySessions = params.sessions
    .filter((s) => matchesStudentClassScope(s, profile))
    .map((s) => stripUndefined(s));

  return {
    kind: 'smit_edu_student_backup',
    version: 1,
    createdAt: params.createdAt || new Date().toISOString(),
    studentEmail: profile?.email || params.accountEmail || '',
    studentName: profile?.fullName || params.accountName || 'Student',
    studentId: profile?.studentId || '',
    batchName: profile?.batchName || myBatch?.name || 'Unassigned',
    counts: {
      assignments: myAssignments.length,
      submissions: mySubmissions.length,
      announcements: myAnnouncements.length,
      forms: myForms.length,
      formResponses: myFormResponses.length,
      sessions: mySessions.length,
    },
    data: {
      profile: profile ? stripUndefined(profile) : null,
      batch: myBatch ? stripUndefined(myBatch) : null,
      assignments: myAssignments,
      submissions: mySubmissions,
      announcements: myAnnouncements,
      forms: myForms,
      formResponses: myFormResponses,
      sessions: mySessions,
    },
  };
}

const safeIdSchema = z.string().regex(SAFE_ID_REGEX, 'Invalid identifier format');

const batchSchema = z.object({
  id: safeIdSchema,
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(30),
  course: z.string().min(1).max(120),
  instructorName: z.string().max(100).default(''),
  term: z.string().max(60).default(''),
  status: z.enum(['active', 'archived']),
}).passthrough();

const studentSchema = z.object({
  id: safeIdSchema,
  studentId: z.string().min(1).max(40),
  fullName: z.string().min(1).max(120),
  email: z.string().email().max(180),
  course: z.string().min(1).max(120),
  batchId: z.string().max(128).default(''),
  batchName: z.string().min(1).max(100),
  batchNumber: z.string().max(20).default(''),
  whatsapp: z.string().max(32).default(''),
  status: z.enum(['active', 'inactive', 'graduated']),
  profileCompleted: z.boolean().default(true),
  enrolledAt: z.string().max(64).default(''),
}).passthrough();

const assignmentSchema = z.object({
  id: safeIdSchema,
  title: z.string().min(1).max(160),
  batchId: z.string().min(1).max(128),
  startAt: z.string().min(1).max(64),
  deadlineAt: z.string().min(1).max(64),
  maxMarks: z.number().min(1).max(1000),
  latePolicy: z.enum(['allow_late', 'reject_late']),
  status: z.enum(['draft', 'published', 'archived']),
}).passthrough();

const submissionSchema = z.object({
  id: safeIdSchema,
  assignmentId: safeIdSchema,
  studentId: safeIdSchema,
  projectTitle: z.string().min(1).max(160),
  submittedAt: z.string().min(1).max(64),
  evaluationStatus: z.enum(['pending_review', 'reviewed', 'approved', 'revision_requested']),
  version: z.number().min(1).max(100),
}).passthrough();

const announcementSchema = z.object({
  id: safeIdSchema,
  title: z.string().min(1).max(180),
  body: z.string().min(1).max(5000),
  category: z.enum(['general', 'deadline', 'event', 'urgent']),
  status: z.enum(['draft', 'scheduled', 'published', 'archived']),
  authorName: z.string().min(1).max(120),
}).passthrough();

const formSchema = z.object({
  id: safeIdSchema,
  title: z.string().min(1).max(180),
  status: z.enum(['draft', 'published', 'archived']),
  createdAt: z.string().min(1).max(64),
  questions: z.array(z.record(z.string(), z.unknown())).max(60),
}).passthrough();

const formResponseSchema = z.object({
  id: safeIdSchema,
  formId: safeIdSchema,
  respondentName: z.string().min(1).max(120),
  submittedAt: z.string().min(1).max(64),
}).passthrough();

const sessionSchema = z.object({
  id: safeIdSchema,
  title: z.string().min(1).max(180),
  type: z.enum(['lecture', 'workshop', 'presentation', 'office_hours']),
  batchName: z.string().min(1).max(100),
  startAt: z.string().min(1).max(64),
  endAt: z.string().min(1).max(64),
  status: z.enum(['scheduled', 'waiting', 'live', 'completed']),
}).passthrough();

const notificationSchema = z.object({
  id: safeIdSchema,
  title: z.string().min(1).max(160),
  message: z.string().max(600),
  type: z.enum([
    'assignment',
    'submission',
    'deadline',
    'announcement',
    'grade',
    'revision',
    'form',
    'session',
  ]),
  recipientRole: z.enum(['all', 'teacher', 'student']),
  read: z.boolean(),
  createdAt: z.string().min(1).max(64),
}).passthrough();

const settingsSchema = z.object({
  campusName: z.string().min(1).max(120),
  academicTerm: z.string().min(1).max(60),
  timezone: z.string().min(1).max(60),
  defaultLatePolicy: z.enum(['allow_late', 'reject_late']).default('allow_late'),
  defaultMaxFileMb: z.number().min(1).max(250).default(25),
}).passthrough();

const adminBackupSchema = z.object({
  kind: z.literal('smit_edu_admin_backup'),
  version: z.literal(1),
  createdAt: z.string().min(1).max(64),
  createdByEmail: z.string().max(180).default('admin'),
  campusName: z.string().max(120).default('SMIT Edu'),
  counts: z.object({
    batches: z.number().nonnegative(),
    students: z.number().nonnegative(),
    assignments: z.number().nonnegative(),
    submissions: z.number().nonnegative(),
    announcements: z.number().nonnegative(),
    forms: z.number().nonnegative(),
    formResponses: z.number().nonnegative(),
    sessions: z.number().nonnegative(),
  }).optional(),
  data: z.object({
    batches: z.array(batchSchema).max(200),
    students: z.array(studentSchema).max(2000),
    assignments: z.array(assignmentSchema).max(1000),
    submissions: z.array(submissionSchema).max(5000),
    announcements: z.array(announcementSchema).max(1000),
    forms: z.array(formSchema).max(500),
    formResponses: z.array(formResponseSchema).max(5000),
    sessions: z.array(sessionSchema).max(500).default([]),
    notifications: z.array(notificationSchema).max(500).default([]),
    settings: settingsSchema,
  }),
});

export function parseAndValidateAdminBackup(
  rawText: string
): { ok: true; backup: AdminBackupPayload } | { ok: false; error: string } {
  if (!rawText || typeof rawText !== 'string') {
    return { ok: false, error: 'Backup file is empty.' };
  }
  if (rawText.length > MAX_BACKUP_JSON_BYTES) {
    return { ok: false, error: 'Backup file exceeds the 5 MB safety limit.' };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON format. Please select a valid SMIT Edu backup (.json) file.' };
  }

  const sanitized = sanitizeJsonValue(parsedRaw);
  const res = adminBackupSchema.safeParse(sanitized);
  if (!res.success) {
    const firstIssue = res.error.issues[0];
    const pathLabel = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
    return {
      ok: false,
      error: `Invalid backup structure (${pathLabel}${firstIssue?.message || 'schema mismatch'}).`,
    };
  }

  const d = res.data.data;
  const normalized: AdminBackupPayload = {
    kind: 'smit_edu_admin_backup',
    version: 1,
    createdAt: res.data.createdAt,
    createdByEmail: res.data.createdByEmail,
    campusName: res.data.campusName,
    counts: {
      batches: d.batches.length,
      students: d.students.length,
      assignments: d.assignments.length,
      submissions: d.submissions.length,
      announcements: d.announcements.length,
      forms: d.forms.length,
      formResponses: d.formResponses.length,
      sessions: d.sessions.length,
    },
    data: {
      batches: d.batches as unknown as Batch[],
      students: d.students as unknown as StudentProfile[],
      assignments: d.assignments as unknown as Assignment[],
      submissions: d.submissions as unknown as Submission[],
      announcements: d.announcements as unknown as Announcement[],
      forms: d.forms as unknown as FormDefinition[],
      formResponses: d.formResponses as unknown as FormResponse[],
      sessions: d.sessions as unknown as CampusSession[],
      notifications: d.notifications as unknown as NotificationItem[],
      settings: d.settings as unknown as WorkspaceSettings,
    },
  };

  return { ok: true, backup: normalized };
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function loadLocalAutoBackups<T>(
  storageKey: string,
  storage?: StorageLike | null
): Array<AutoBackupRecord<T>> {
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return [];
  try {
    const raw = store.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AutoBackupRecord<T> =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.createdAt === 'string' &&
        Boolean(item.payload)
    );
  } catch {
    return [];
  }
}

export function saveLocalAutoBackup<T>(
  storageKey: string,
  record: AutoBackupRecord<T>,
  maxSnapshots = MAX_AUTOBACKUP_SNAPSHOTS,
  storage?: StorageLike | null
): Array<AutoBackupRecord<T>> {
  const existing = loadLocalAutoBackups<T>(storageKey, storage);
  const next = [record, ...existing.filter((item) => item.id !== record.id)].slice(
    0,
    Math.max(1, maxSnapshots)
  );
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (store) {
    try {
      store.setItem(storageKey, JSON.stringify(next));
    } catch {
      // If storage quota is tight, fall back to storing just the single latest snapshot
      try {
        store.setItem(storageKey, JSON.stringify([record]));
        return [record];
      } catch {
        // Ignore quota failure without breaking the app
      }
    }
  }
  return next;
}

export function downloadBackupJson(filename: string, payload: unknown): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
