const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function normalizeBatchSlug(name = '') {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function matchesClassScope(item, target, { includeGlobal = true } = {}) {
  if (!target) return true;
  const targetId = String(target.id || '').trim();
  const targetName = String(target.name || '').trim().toLowerCase();
  if (!targetId && !targetName) return true;

  const itemBatchId = String(item?.batchId || '').trim();
  const itemBatchName = String(item?.batchName || '').trim().toLowerCase();

  if (includeGlobal) {
    if (
      itemBatchId === 'all' ||
      itemBatchName === 'all batches' ||
      itemBatchName === 'all classes' ||
      itemBatchName === 'all'
    ) {
      return true;
    }
  }

  if (targetId && itemBatchId && itemBatchId === targetId) {
    return true;
  }
  if (targetName && itemBatchName && itemBatchName === targetName) {
    return true;
  }
  if (targetName && itemBatchId && itemBatchId === `batch_${normalizeBatchSlug(targetName)}`) {
    return true;
  }
  return false;
}

function getAssignedStudents(assignment, students) {
  const activeStudents = students.filter((s) => s.status !== 'inactive');
  if (Array.isArray(assignment?.targetStudentIds) && assignment.targetStudentIds.length > 0) {
    const targetSet = new Set(assignment.targetStudentIds);
    return activeStudents.filter((s) => targetSet.has(s.id));
  }
  const normalizedBatchName = String(assignment?.batchName || '').trim().toLowerCase();
  const isGlobalBatch =
    assignment?.batchId === 'all' &&
    (!normalizedBatchName ||
      normalizedBatchName === 'all batches' ||
      normalizedBatchName === 'all classes' ||
      normalizedBatchName === 'all');
  if (isGlobalBatch) return activeStudents;

  return activeStudents.filter((s) =>
    matchesClassScope(
      s,
      { id: assignment?.batchId, name: assignment?.batchName },
      { includeGlobal: false }
    )
  );
}

export function deduplicateSubmissionsByStudentAndAssignment(submissions = []) {
  const byKey = new Map();
  for (const sub of submissions) {
    if (!sub) continue;
    const key = `${sub.assignmentId}::${sub.studentId || sub.studentUid || sub.id}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, sub);
      continue;
    }
    const subVersion = Number(sub.version) || 1;
    const existingVersion = Number(existing.version) || 1;
    if (subVersion > existingVersion) {
      byKey.set(key, sub);
      continue;
    }
    if (subVersion === existingVersion) {
      const subMs = new Date(sub.submittedAt).getTime();
      const existingMs = new Date(existing.submittedAt).getTime();
      if ((Number.isFinite(subMs) ? subMs : 0) > (Number.isFinite(existingMs) ? existingMs : 0)) {
        byKey.set(key, sub);
      }
    }
  }
  return Array.from(byKey.values());
}

/**
 * Compute aggregate overall Admin Portal statistics & sanitized public summaries
 * without leaking any student PII, emails, or respondent private answers.
 */
export function computePublicPortalSummary({
  batches = [],
  students = [],
  assignments = [],
  submissions = [],
  forms = [],
  formResponses = [],
  announcements = [],
  now = new Date(),
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const dedupedSubs = deduplicateSubmissionsByStudentAndAssignment(submissions);

  const sortedAssignments = [...assignments].sort((a, b) => {
    const tA = new Date(a?.createdAt || a?.startAt || 0).getTime();
    const tB = new Date(b?.createdAt || b?.startAt || 0).getTime();
    return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
  });

  const publishedAssignmentsRaw = sortedAssignments.filter((a) => a?.status === 'published');
  const publishedIdSet = new Set(publishedAssignmentsRaw.map((a) => a.id));
  const publishedSubmissions = dedupedSubs.filter((sub) => publishedIdSet.has(sub.assignmentId));

  // Count deduplicated submissions per assignment
  const submissionCountByAssignment = new Map();
  for (const sub of dedupedSubs) {
    submissionCountByAssignment.set(
      sub.assignmentId,
      (submissionCountByAssignment.get(sub.assignmentId) || 0) + 1
    );
  }

  // Expected slots across published assignments & assigned students (exact parity with TeacherDashboard)
  let totalExpected = 0;
  let unsubmittedSlots = 0;
  let overdueSlots = 0;

  const submissionKeySet = new Set(
    publishedSubmissions.map((sub) => `${sub.assignmentId}::${sub.studentId}`)
  );

  const publishedAssignments = publishedAssignmentsRaw.map((asgn) => {
    const roster = getAssignedStudents(asgn, students);
    totalExpected += roster.length;
    const deadlineMs = new Date(asgn.deadlineAt).getTime();
    const isPastDeadline = Number.isFinite(deadlineMs) && deadlineMs < nowMs;
    for (const student of roster) {
      if (!submissionKeySet.has(`${asgn.id}::${student.id}`)) {
        unsubmittedSlots += 1;
        if (isPastDeadline) overdueSlots += 1;
      }
    }

    return {
      id: asgn.id,
      title: asgn.title,
      projectName: asgn.projectName || '',
      course: asgn.course || '',
      batchId: asgn.batchId || 'all',
      batchName: asgn.batchName || 'All Batches',
      projectType: asgn.projectType || 'Web Project',
      startAt: asgn.startAt,
      deadlineAt: asgn.deadlineAt,
      presentationAt: asgn.presentationAt || '',
      maxMarks: Number(asgn.maxMarks) || 100,
      status: asgn.status,
      createdAt: asgn.createdAt || asgn.startAt || '',
      submissionCount: submissionCountByAssignment.get(asgn.id) || 0,
      assignedCount: roster.length || students.length,
    };
  });

  const submissionRate =
    totalExpected > 0
      ? Math.min(100, Math.round((publishedSubmissions.length / totalExpected) * 100))
      : 0;

  const submittedOnTime = publishedSubmissions.filter((s) => !s.isLate).length;
  const submittedLate = publishedSubmissions.filter((s) => Boolean(s.isLate)).length;
  const submissionSplit = [
    { name: 'On Time', value: submittedOnTime, color: '#2563EB' },
    { name: 'Late', value: submittedLate, color: '#F59E0B' },
    { name: 'Unsubmitted', value: Math.max(0, unsubmittedSlots - overdueSlots), color: '#64748B' },
    { name: 'Overdue', value: overdueSlots, color: '#EF4444' },
  ].filter((item) => item.value > 0);

  // Monthly activity buckets (last 6 months) across all assignments and submissions
  const monthMap = new Map();
  const touchMonth = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!monthMap.has(key)) {
      monthMap.set(key, {
        month: `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
        sortKey: d.getFullYear() * 12 + d.getMonth(),
        assignments: 0,
        submissions: 0,
      });
    }
    return monthMap.get(key);
  };

  for (const a of sortedAssignments) {
    const bucket = touchMonth(a.createdAt || a.startAt);
    if (bucket) bucket.assignments += 1;
  }
  for (const s of dedupedSubs) {
    const bucket = touchMonth(s.submittedAt);
    if (bucket) bucket.submissions += 1;
  }

  const monthlyActivity = Array.from(monthMap.values())
    .sort((a, b) => a.sortKey - b.sortKey)
    .slice(-6)
    .map(({ month, assignments: aCount, submissions: sCount }) => ({
      month,
      assignments: aCount,
      submissions: sCount,
    }));

  // Forms and responses counts
  const responseCountByForm = new Map();
  for (const resp of formResponses) {
    if (!resp?.formId) continue;
    responseCountByForm.set(resp.formId, (responseCountByForm.get(resp.formId) || 0) + 1);
  }

  const allFormIds = new Set(forms.map((f) => f.id));
  const publishedForms = forms
    .filter((f) => f?.status === 'published')
    .map((form) => ({
      id: form.id,
      title: form.title,
      description: form.description || '',
      batchId: form.batchId || 'all',
      batchName: form.batchName || 'All Batches',
      status: form.status,
      allowMultipleResponses: Boolean(form.allowMultipleResponses),
      questions: Array.isArray(form.questions) ? form.questions : [],
      createdAt: form.createdAt || '',
      updatedAt: form.updatedAt || '',
      responseCount: responseCountByForm.get(form.id) || 0,
    }));

  const formsResponsesCount = formResponses.filter((r) => allFormIds.has(r.formId)).length;

  const publishedAnnouncements = [...announcements]
    .filter((a) => a?.status === 'published')
    .sort((a, b) => {
      const tA = new Date(a?.publishedAt || a?.createdAt || 0).getTime();
      const tB = new Date(b?.publishedAt || b?.createdAt || 0).getTime();
      return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
    })
    .map((ann) => ({
      id: ann.id,
      title: ann.title,
      body: ann.body,
      category: ann.category || 'General',
      authorName: ann.authorName || 'Faculty',
      batchId: ann.batchId || 'all',
      batchName: ann.batchName || 'All Batches',
      status: ann.status,
      publishedAt: ann.publishedAt || '',
    }));

  const gradedCount = dedupedSubs.filter((s) => typeof s.marks === 'number').length;
  const activeStudentsCount = students.filter((s) => s.status !== 'inactive').length;

  return {
    assignments: publishedAssignments,
    forms: publishedForms,
    announcements: publishedAnnouncements,
    stats: {
      batchesCount: batches.length,
      studentsCount: students.length,
      activeStudentsCount,
      assignmentsCount: publishedAssignments.length,
      totalAssignmentsCount: sortedAssignments.length,
      submissionsCount: dedupedSubs.length,
      totalSubmissionVersionsCount: submissions.length,
      gradedCount,
      formsCount: publishedForms.length,
      formsResponsesCount,
      announcementsCount: publishedAnnouncements.length,
      submissionRate,
      submissionSplit,
      monthlyActivity,
    },
  };
}
