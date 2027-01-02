import test from 'node:test';
import assert from 'node:assert/strict';
import { computePublicPortalSummary } from './publicMetrics.js';

test('computePublicPortalSummary aggregates multi-batch Admin numbers accurately and strips PII', () => {
  const now = new Date('2027-02-15T12:00:00Z');
  const batches = [
    { id: 'b5', name: 'Batch 5', status: 'active' },
    { id: 'b6', name: 'Batch 6', status: 'active' },
  ];
  const students = [
    { id: 's1', batchId: 'b5', batchName: 'Batch 5', status: 'active', email: 'secret1@example.com' },
    { id: 's2', batchId: 'b5', batchName: 'Batch 5', status: 'active', email: 'secret2@example.com' },
    { id: 's3', batchId: 'b6', batchName: 'Batch 6', status: 'active', email: 'secret3@example.com' },
    { id: 's4', batchId: 'b6', batchName: 'Batch 6', status: 'inactive', email: 'secret4@example.com' },
  ];
  const assignments = [
    {
      id: 'a1',
      title: 'All Cohort Capstone',
      batchId: 'all',
      batchName: 'All Batches',
      status: 'published',
      startAt: '2027-02-01T00:00:00Z',
      deadlineAt: '2027-02-20T00:00:00Z',
      createdAt: '2027-02-01T00:00:00Z',
      maxMarks: 100,
    },
    {
      id: 'a2',
      title: 'Batch 5 Sprint',
      batchId: 'b5',
      batchName: 'Batch 5',
      status: 'published',
      startAt: '2027-01-10T00:00:00Z',
      deadlineAt: '2027-02-10T00:00:00Z',
      createdAt: '2027-01-10T00:00:00Z',
      maxMarks: 50,
    },
    {
      id: 'a3',
      title: 'Draft Assignment',
      batchId: 'all',
      batchName: 'All Batches',
      status: 'draft',
      startAt: '2027-02-10T00:00:00Z',
      deadlineAt: '2027-02-28T00:00:00Z',
      createdAt: '2027-02-10T00:00:00Z',
    },
  ];
  const submissions = [
    { id: 'sub1', assignmentId: 'a1', studentId: 's1', version: 1, submittedAt: '2027-02-05T10:00:00Z', isLate: false, marks: 90 },
    // Resubmission v2 for s1 on a1 should deduplicate cleanly
    { id: 'sub2', assignmentId: 'a1', studentId: 's1', version: 2, submittedAt: '2027-02-06T10:00:00Z', isLate: false, marks: 95 },
    { id: 'sub3', assignmentId: 'a2', studentId: 's2', version: 1, submittedAt: '2027-02-11T10:00:00Z', isLate: true, marks: null },
  ];
  const forms = [
    { id: 'f1', title: 'Proposal Form', status: 'published', questions: [{ id: 'q1' }] },
    { id: 'f2', title: 'Internal Draft', status: 'draft', questions: [] },
  ];
  const formResponses = [
    { id: 'r1', formId: 'f1', respondentEmail: 'hidden@example.com' },
    { id: 'r2', formId: 'f1', respondentEmail: 'hidden2@example.com' },
    { id: 'r3', formId: 'f2', respondentEmail: 'hidden3@example.com' },
  ];
  const announcements = [
    { id: 'ann1', title: 'Demo Day', body: 'Friday at 3pm', status: 'published', publishedAt: '2027-02-12T00:00:00Z' },
    { id: 'ann2', title: 'Hidden Draft', body: 'Wait', status: 'draft' },
  ];

  const result = computePublicPortalSummary({
    batches,
    students,
    assignments,
    submissions,
    forms,
    formResponses,
    announcements,
    now,
  });

  // Overall totals across batches
  assert.equal(result.stats.batchesCount, 2);
  assert.equal(result.stats.studentsCount, 4);
  assert.equal(result.stats.activeStudentsCount, 3);
  assert.equal(result.stats.assignmentsCount, 2);
  assert.equal(result.stats.totalAssignmentsCount, 3);
  assert.equal(result.stats.submissionsCount, 2);
  assert.equal(result.stats.totalSubmissionVersionsCount, 3);
  assert.equal(result.stats.gradedCount, 1);
  assert.equal(result.stats.formsCount, 1);
  assert.equal(result.stats.formsResponsesCount, 3);
  assert.equal(result.stats.announcementsCount, 1);

  // Expected slots: a1 -> 3 active students (1 sub), a2 -> 2 active B5 students (1 late sub) => 2 / 5 = 40%
  assert.equal(result.stats.submissionRate, 40);
  assert.deepEqual(result.stats.submissionSplit, [
    { name: 'On Time', value: 1, color: '#2563EB' },
    { name: 'Late', value: 1, color: '#F59E0B' },
    { name: 'Unsubmitted', value: 2, color: '#64748B' },
    { name: 'Overdue', value: 1, color: '#EF4444' },
  ]);

  assert.equal(result.assignments.length, 2);
  assert.equal(result.assignments[0].id, 'a1');
  assert.equal(result.assignments[0].submissionCount, 1);
  assert.equal(result.assignments[0].assignedCount, 3);
  assert.equal(result.assignments[1].id, 'a2');
  assert.equal(result.assignments[1].submissionCount, 1);
  assert.equal(result.assignments[1].assignedCount, 2);

  assert.equal(result.forms.length, 1);
  assert.equal(result.forms[0].responseCount, 2);

  assert.equal(result.stats.monthlyActivity.length, 2);
  assert.equal(result.stats.monthlyActivity[0].month, 'Jan 27');
  assert.equal(result.stats.monthlyActivity[1].month, 'Feb 27');

  // Ensure no student emails or private PII leaked into serialized output
  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes('secret1@example.com'), false);
  assert.equal(serialized.includes('hidden@example.com'), false);
});
