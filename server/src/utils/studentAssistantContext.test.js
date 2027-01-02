import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssistantSystemInstruction,
  buildInteractionInputSteps,
  buildStudentAssistantSnapshot,
  extractTextFromInteractionEvent,
  mapGeminiErrorToUserMessage,
  matchesStudentClassScope,
} from './studentAssistantContext.js';

test('matchesStudentClassScope filters strictly by student batch or targetStudentIds', () => {
  const student = { id: 'stu_1', batchId: 'batch_wma_b5', batchName: 'WMA Batch 5' };
  assert.equal(matchesStudentClassScope({ batchId: 'all', batchName: 'All Batches' }, student), true);
  assert.equal(matchesStudentClassScope({ batchId: 'batch_wma_b5', batchName: 'WMA Batch 5' }, student), true);
  assert.equal(matchesStudentClassScope({ batchId: 'batch_other', batchName: 'AI Batch 2' }, student), false);
  assert.equal(matchesStudentClassScope({ batchId: 'all', targetStudentIds: ['stu_2'] }, student), false);
  assert.equal(matchesStudentClassScope({ batchId: 'all', targetStudentIds: ['stu_1'] }, student), true);
});

test('buildStudentAssistantSnapshot builds scoped student snapshot with focused assignment details', () => {
  const now = new Date('2027-01-10T10:00:00.000Z');
  const snapshot = buildStudentAssistantSnapshot({
    user: { role: 'student', displayName: 'Ali Hamza' },
    studentProfile: {
      id: 'stu_1',
      fullName: 'Ali Hamza',
      studentId: 'WMA-501',
      batchId: 'b1',
      batchName: 'WMA Batch 5',
    },
    batches: [
      { id: 'b1', name: 'WMA Batch 5', course: 'Web & Mobile App', instructorName: 'Sir Bilal', term: '2027' },
    ],
    assignments: [
      {
        id: 'asg_1',
        title: 'Build Weather App',
        summary: 'Fetch live weather using Open-Meteo',
        instructions: 'Use React hooks and display 5-day forecast.',
        requirements: ['Responsive cards', 'Error handling'],
        batchId: 'b1',
        batchName: 'WMA Batch 5',
        status: 'published',
        startAt: '2027-01-01T00:00:00.000Z',
        deadlineAt: '2027-01-15T23:59:00.000Z',
        maxMarks: 100,
        requireGithub: true,
        requireLiveUrl: true,
      },
      {
        id: 'asg_other_batch',
        title: 'Secret Other Batch Task',
        batchId: 'b2',
        batchName: 'Other Batch',
        status: 'published',
        startAt: '2027-01-01T00:00:00.000Z',
        deadlineAt: '2027-01-15T23:59:00.000Z',
      },
      {
        id: 'asg_draft',
        title: 'Unpublished Draft Task',
        batchId: 'b1',
        batchName: 'WMA Batch 5',
        status: 'draft',
        startAt: '2027-01-01T00:00:00.000Z',
        deadlineAt: '2027-01-15T23:59:00.000Z',
      },
    ],
    submissions: [
      {
        id: 'sub_1',
        assignmentId: 'asg_1',
        projectTitle: 'Karachi Weather',
        evaluationStatus: 'revision_requested',
        marks: 72,
        feedback: 'Add loading skeleton',
        version: 1,
      },
    ],
    attendance: [
      { attendanceDate: '2027-01-08', status: 'present' },
      { attendanceDate: '2027-01-09', status: 'absent' },
    ],
    focusedAssignmentId: 'asg_1',
    now,
  });

  assert.equal(snapshot.student.name, 'Ali Hamza');
  assert.equal(snapshot.student.instructorName, 'Sir Bilal');
  assert.equal(snapshot.assignments.length, 1);
  assert.equal(snapshot.assignments[0].id, 'asg_1');
  assert.equal(snapshot.assignments[0].instructions, 'Use React hooks and display 5-day forecast.');
  assert.deepEqual(snapshot.assignments[0].requirements, ['Responsive cards', 'Error handling']);
  assert.equal(snapshot.assignments[0].mySubmission.feedback, 'Add loading skeleton');
  assert.equal(snapshot.attendance.ratePercent, 50);
  assert.equal(snapshot.focusedAssignmentTitle, 'Build Weather App');

  const prompt = buildAssistantSystemInstruction(snapshot);
  assert.match(prompt, /SMIT Study AI/);
  assert.match(prompt, /<student_portal_context>/);
  assert.doesNotMatch(prompt, /Secret Other Batch Task/);
  assert.doesNotMatch(prompt, /Unpublished Draft Task/);
});

test('buildInteractionInputSteps converts turns to user_input / model_output steps', () => {
  const steps = buildInteractionInputSteps(
    [
      { role: 'assistant', text: 'Should be trimmed if leading assistant' },
      { role: 'user', text: 'Assalam o Alaikum' },
      { role: 'assistant', text: 'Wa Alaikum Assalam!' },
      { role: 'user', text: 'Ye assignment samjha do' },
    ],
    'Build Weather App'
  );

  assert.equal(steps.length, 3);
  assert.equal(steps[0].type, 'user_input');
  assert.equal(steps[1].type, 'model_output');
  assert.equal(steps[2].type, 'user_input');
  assert.match(steps[2].content[0].text, /Build Weather App/);
  assert.match(steps[2].content[0].text, /Ye assignment samjha do/);
});

test('extractTextFromInteractionEvent parses Interactions API step.delta events', () => {
  assert.equal(
    extractTextFromInteractionEvent({
      event_type: 'step.delta',
      delta: { type: 'text', text: 'Hello student' },
    }),
    'Hello student'
  );
  assert.equal(
    extractTextFromInteractionEvent({
      event_type: 'step.delta',
      delta: { type: 'thought_summary', content: { text: 'internal' } },
    }),
    ''
  );
  assert.equal(extractTextFromInteractionEvent({ event_type: 'interaction.completed' }), '');
});

test('mapGeminiErrorToUserMessage handles auth, quota, model, and generic failures', () => {
  assert.equal(mapGeminiErrorToUserMessage({ status: 403 }).code, 'GEMINI_AUTH_ERROR');
  assert.equal(mapGeminiErrorToUserMessage({ status: 429 }).code, 'GEMINI_QUOTA_EXCEEDED');
  assert.equal(mapGeminiErrorToUserMessage({ status: 404 }).code, 'GEMINI_MODEL_ERROR');
  assert.equal(mapGeminiErrorToUserMessage(new Error('network blip')).code, 'GEMINI_UPSTREAM_ERROR');
});
