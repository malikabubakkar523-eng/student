import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_AUTOBACKUP_STORAGE_KEY,
  compactAdminBackupForLocalStorage,
  createAdminBackupPayload,
  createStudentBackupPayload,
  loadLocalAutoBackups,
  MAX_BACKUP_JSON_BYTES,
  parseAndValidateAdminBackup,
  saveLocalAutoBackup,
  type StorageLike,
} from './backupLogic';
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

const baseSettings: WorkspaceSettings = {
  campusName: 'SMIT Edu',
  academicTerm: 'Batch 5 · 2026',
  timezone: 'Asia/Karachi',
  defaultLatePolicy: 'allow_late',
  defaultMaxFileMb: 25,
  autoNotifyStudents: true,
  defaultAllowResubmission: true,
  autoBackupEnabled: true,
};

const sampleBatches: Batch[] = [
  { id: 'b5', name: 'Batch 5', code: 'WMA-05', course: 'Web & Mobile', instructorName: 'Sir Tatheer', term: '2026', status: 'active' },
  { id: 'b6', name: 'Batch 6', code: 'WMA-06', course: 'AI', instructorName: 'Sir Ali', term: '2026', status: 'active' },
];

const sampleStudents: StudentProfile[] = [
  {
    id: 'stu_5', uid: 'uid_5', studentId: 'SMIT-501', fullName: 'Ayesha Khan', email: 'ayesha@smit.edu',
    whatsapp: '+923001112233', course: 'Web & Mobile', batchId: 'b5', batchName: 'Batch 5', batchNumber: '5',
    avatarUrl: 'data:image/png;base64,AAA', status: 'active', profileCompleted: true, enrolledAt: '2026-09-01T00:00:00Z',
  },
  {
    id: 'stu_6', uid: 'uid_6', studentId: 'SMIT-601', fullName: 'Bilal Ahmed', email: 'bilal@smit.edu',
    whatsapp: '+923009998877', course: 'AI', batchId: 'b6', batchName: 'Batch 6', batchNumber: '6',
    status: 'active', profileCompleted: true, enrolledAt: '2026-09-02T00:00:00Z',
  },
];

const sampleAssignments: Assignment[] = [
  {
    id: 'asgn_5', title: 'React Dashboard', summary: 'Build SPA', instructions: 'Use TS', requirements: [],
    course: 'Web & Mobile', batchId: 'b5', batchName: 'Batch 5', targetStudentIds: [], projectType: 'Web',
    startAt: '2026-12-01T00:00:00Z', deadlineAt: '2027-01-15T00:00:00Z', timezone: 'Asia/Karachi',
    maxMarks: 100, rubric: [], allowedFileTypes: [], maxFileSizeMb: 25, requireGithub: true, requireLiveUrl: false,
    attachments: [], latePolicy: 'allow_late', allowResubmission: true, status: 'published',
    createdBy: 't1', createdAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'asgn_6', title: 'Python Agent', summary: 'Batch 6 only', instructions: 'API', requirements: [],
    course: 'AI', batchId: 'b6', batchName: 'Batch 6', targetStudentIds: [], projectType: 'AI',
    startAt: '2026-12-01T00:00:00Z', deadlineAt: '2027-01-15T00:00:00Z', timezone: 'Asia/Karachi',
    maxMarks: 100, rubric: [], allowedFileTypes: [], maxFileSizeMb: 25, requireGithub: false, requireLiveUrl: false,
    attachments: [], latePolicy: 'allow_late', allowResubmission: true, status: 'published',
    createdBy: 't1', createdAt: '2026-12-01T00:00:00Z',
  },
];

const sampleSubmissions: Submission[] = [
  {
    id: 'sub_5', assignmentId: 'asgn_5', studentId: 'stu_5', studentUid: 'uid_5', studentName: 'Ayesha Khan',
    projectTitle: 'Campus Portal', projectDescription: 'Built full portal with React and TypeScript.',
    attachments: [], submittedAt: '2026-12-20T10:00:00Z', isLate: false, version: 1, versions: [],
    evaluationStatus: 'approved', marks: 95,
  },
  {
    id: 'sub_6', assignmentId: 'asgn_6', studentId: 'stu_6', studentUid: 'uid_6', studentName: 'Bilal Ahmed',
    projectTitle: 'Private Bot', projectDescription: 'Other student private project.',
    attachments: [], submittedAt: '2026-12-21T10:00:00Z', isLate: false, version: 1, versions: [],
    evaluationStatus: 'pending_review',
  },
];

const sampleAnnouncements: Announcement[] = [
  {
    id: 'ann_5', title: 'Batch 5 Notice', body: 'Open https://smit.edu/?form=form_5', category: 'general',
    batchName: 'Batch 5', status: 'published', authorName: 'Sir Tatheer', createdBy: 't1',
    publishedAt: '2026-12-25T10:00:00Z',
  },
  {
    id: 'ann_draft', title: 'Hidden Draft', body: 'Internal only', category: 'general',
    batchName: 'All Batches', status: 'draft', authorName: 'Sir Tatheer', createdBy: 't1',
  },
  {
    id: 'ann_6', title: 'Batch 6 Notice', body: 'Batch 6 schedule', category: 'general',
    batchName: 'Batch 6', status: 'published', authorName: 'Sir Ali', createdBy: 't2',
  },
];

const sampleForms: FormDefinition[] = [
  {
    id: 'form_5', title: 'Batch 5 Check-in', description: 'Weekly check', status: 'published',
    batchName: 'Batch 5', allowMultipleResponses: false, restrictToAssigned: true,
    questions: [{ id: 'q1', type: 'short_answer', label: 'Progress', required: true }],
    createdAt: '2026-12-10T00:00:00Z', createdBy: 't1',
  },
  {
    id: 'form_6', title: 'Batch 6 Form', description: 'Other class', status: 'published',
    batchName: 'Batch 6', allowMultipleResponses: false, restrictToAssigned: true,
    questions: [], createdAt: '2026-12-10T00:00:00Z', createdBy: 't2',
  },
];

const sampleResponses: FormResponse[] = [
  {
    id: 'resp_5', formId: 'form_5', respondentUid: 'uid_5', respondentName: 'Ayesha Khan',
    respondentEmail: 'ayesha@smit.edu', studentId: 'stu_5', answers: { q1: 'Done' }, submittedAt: '2026-12-12T00:00:00Z',
  },
  {
    id: 'resp_6', formId: 'form_6', respondentUid: 'uid_6', respondentName: 'Bilal Ahmed',
    respondentEmail: 'bilal@smit.edu', studentId: 'stu_6', answers: { q1: 'Other' }, submittedAt: '2026-12-12T00:00:00Z',
  },
];

const sampleSessions: CampusSession[] = [
  {
    id: 'sess_5', title: 'Batch 5 Review', description: 'Live', type: 'presentation', batchId: 'b5',
    batchName: 'Batch 5', startAt: '2026-12-30T10:00:00Z', endAt: '2026-12-30T11:00:00Z',
    resources: [], status: 'scheduled', createdBy: 't1',
  },
];

const sampleNotifications: NotificationItem[] = [];

test('createAdminBackupPayload and parseAndValidateAdminBackup round-trip cleanly and strip prototype pollution', () => {
  const payload = createAdminBackupPayload({
    createdByEmail: 'admin@smit.edu',
    batches: sampleBatches,
    students: sampleStudents,
    assignments: sampleAssignments,
    submissions: sampleSubmissions,
    announcements: sampleAnnouncements,
    forms: sampleForms,
    formResponses: sampleResponses,
    sessions: sampleSessions,
    notifications: sampleNotifications,
    settings: baseSettings,
  });

  assert.equal(payload.kind, 'smit_edu_admin_backup');
  assert.equal(payload.counts.batches, 2);
  assert.equal(payload.counts.students, 2);

  // Inject prototype key inside raw JSON string and ensure validator strips it safely
  const rawJson = JSON.stringify(payload).replace('"kind":', '"__proto__":{"polluted":true},"kind":');
  const parsed = parseAndValidateAdminBackup(rawJson);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.backup.counts.batches, 2);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
  }
});

test('parseAndValidateAdminBackup rejects malformed, oversized, or invalid-ID backup payloads', () => {
  assert.equal(parseAndValidateAdminBackup('').ok, false);
  assert.equal(parseAndValidateAdminBackup('not json').ok, false);
  assert.equal(parseAndValidateAdminBackup('x'.repeat(MAX_BACKUP_JSON_BYTES + 10)).ok, false);

  const badKind = parseAndValidateAdminBackup(JSON.stringify({ kind: 'wrong', version: 1 }));
  assert.equal(badKind.ok, false);

  const badIdPayload = createAdminBackupPayload({
    createdByEmail: 'admin@smit.edu',
    batches: [{ ...sampleBatches[0], id: '../bad/id' }],
    students: [],
    assignments: [],
    submissions: [],
    announcements: [],
    forms: [],
    formResponses: [],
    sessions: [],
    notifications: [],
    settings: baseSettings,
  });
  const badIdRes = parseAndValidateAdminBackup(JSON.stringify(badIdPayload));
  assert.equal(badIdRes.ok, false);
});

test('createStudentBackupPayload isolates only that student batch data and never leaks other students records', () => {
  const stuBackup = createStudentBackupPayload({
    studentProfile: sampleStudents[0],
    accountUid: 'uid_5',
    accountEmail: 'ayesha@smit.edu',
    batches: sampleBatches,
    assignments: sampleAssignments,
    submissions: sampleSubmissions,
    announcements: sampleAnnouncements,
    forms: sampleForms,
    formResponses: sampleResponses,
    sessions: sampleSessions,
  });

  assert.equal(stuBackup.kind, 'smit_edu_student_backup');
  assert.equal(stuBackup.data.batch?.id, 'b5');
  assert.deepEqual(stuBackup.data.assignments.map((a) => a.id), ['asgn_5']);
  assert.deepEqual(stuBackup.data.submissions.map((s) => s.id), ['sub_5']);
  assert.deepEqual(stuBackup.data.announcements.map((a) => a.id), ['ann_5']);
  assert.deepEqual(stuBackup.data.forms.map((f) => f.id), ['form_5']);
  assert.deepEqual(stuBackup.data.formResponses.map((r) => r.id), ['resp_5']);
});

test('saveLocalAutoBackup enforces ring buffer max snapshots and compactAdminBackupForLocalStorage strips heavy base64 images', () => {
  const memory = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => {
      memory.set(k, v);
    },
  };

  const payload = compactAdminBackupForLocalStorage(
    createAdminBackupPayload({
      createdByEmail: 'admin@smit.edu',
      batches: sampleBatches,
      students: sampleStudents,
      assignments: sampleAssignments,
      submissions: sampleSubmissions,
      announcements: sampleAnnouncements,
      forms: sampleForms,
      formResponses: sampleResponses,
      sessions: sampleSessions,
      notifications: sampleNotifications,
      settings: baseSettings,
    })
  );
  assert.equal(payload.data.students[0].avatarUrl, undefined);

  for (let i = 1; i <= 5; i++) {
    saveLocalAutoBackup(
      ADMIN_AUTOBACKUP_STORAGE_KEY,
      { id: `snap_${i}`, createdAt: `2026-12-0${i}T00:00:00Z`, summary: `Snap ${i}`, payload },
      3,
      mockStorage
    );
  }
  const loaded = loadLocalAutoBackups(ADMIN_AUTOBACKUP_STORAGE_KEY, mockStorage);
  assert.equal(loaded.length, 3);
  assert.deepEqual(loaded.map((r) => r.id), ['snap_5', 'snap_4', 'snap_3']);
});
