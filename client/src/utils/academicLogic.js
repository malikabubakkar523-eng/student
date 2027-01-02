function stripUndefined(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== void 0).map((item) => stripUndefined(item));
  }
  if (value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== void 0) {
        out[k] = stripUndefined(v);
      }
    }
    return out;
  }
  return value;
}
function isSafeExternalUrl(raw) {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function normalizeUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
function resolveNotificationTarget(notif, role) {
  if (role === "teacher") {
    switch (notif.type) {
      case "submission":
      case "grade":
      case "revision":
        return { portal: "teacher", page: "submitted_assignments", targetId: notif.targetId };
      case "assignment":
      case "deadline":
        return { portal: "teacher", page: "assignments", targetId: notif.targetId };
      case "form":
        return { portal: "teacher", page: "forms", targetId: notif.targetId };
      case "announcement":
        return { portal: "teacher", page: "announcements", targetId: notif.targetId };
      default:
        return { portal: "teacher", page: "dashboard", targetId: notif.targetId };
    }
  }
  switch (notif.type) {
    case "assignment":
    case "deadline":
    case "revision":
      return { portal: "student", page: "assignments", targetId: notif.targetId };
    case "grade":
      return { portal: "student", page: "results", targetId: notif.targetId };
    case "form":
      return {
        portal: "student",
        page: "forms",
        targetId: notif.targetId,
        shareFormId: notif.targetId
      };
    case "announcement":
      return { portal: "student", page: "announcements", targetId: notif.targetId };
    default:
      return { portal: "student", page: "dashboard", targetId: notif.targetId };
  }
}
function sortAssignmentsNewestFirst(assignments) {
  return [...assignments].sort((a, b) => {
    const tA = new Date(a.createdAt || a.startAt).getTime();
    const tB = new Date(b.createdAt || b.startAt).getTime();
    return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
  });
}
function isAssignmentDeadlineOver(assignment, now = /* @__PURE__ */ new Date()) {
  const deadlineMs = new Date(assignment.deadlineAt).getTime();
  return Number.isFinite(deadlineMs) && now.getTime() > deadlineMs;
}
function getAssignmentLifecycle(assignment, now = /* @__PURE__ */ new Date()) {
  if (assignment.status === "draft") return "draft";
  if (assignment.status === "archived") return "archived";
  const nowMs = now.getTime();
  const startMs = new Date(assignment.startAt).getTime();
  const deadlineMs = new Date(assignment.deadlineAt).getTime();
  if (Number.isFinite(startMs) && nowMs < startMs) return "scheduled";
  if (Number.isFinite(deadlineMs) && nowMs > deadlineMs) return "closed";
  return "active";
}
function isGlobalBatchTarget(item) {
  const itemBatchId = (item.batchId || "").trim().toLowerCase();
  const itemBatchName = (item.batchName || "").trim().toLowerCase();
  if (itemBatchId === "all") {
    return !itemBatchName || itemBatchName === "all batches" || itemBatchName === "all classes" || itemBatchName === "all";
  }
  if (!itemBatchId) {
    return itemBatchName === "all batches" || itemBatchName === "all classes" || itemBatchName === "all";
  }
  return false;
}
function splitCurrentAndHistoryAssignments(assignments, now = /* @__PURE__ */ new Date()) {
  const sorted = sortAssignmentsNewestFirst(assignments);
  const current = [];
  const history = [];
  for (const a of sorted) {
    if (a.status === "draft") continue;
    if (a.status === "archived" || isAssignmentDeadlineOver(a, now)) {
      history.push(a);
    } else {
      current.push(a);
    }
  }
  return { current, history };
}
function deduplicateSubmissionsByStudentAndAssignment(submissions) {
  const byKey = /* @__PURE__ */ new Map();
  for (const sub of submissions) {
    const key = `${sub.assignmentId}::${sub.studentId || sub.studentUid || sub.id}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, sub);
      continue;
    }
    const subVersion = sub.version || 1;
    const existingVersion = existing.version || 1;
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
function matchesStudentClassScope(item, studentProfile) {
  if (item.targetStudentIds && item.targetStudentIds.length > 0) {
    return Boolean(studentProfile?.id && item.targetStudentIds.includes(studentProfile.id));
  }
  if (isGlobalBatchTarget(item)) {
    return true;
  }
  if (!studentProfile || !studentProfile.batchId?.trim() && !studentProfile.batchName?.trim()) {
    return false;
  }
  return matchesClassScope(
    item,
    { id: studentProfile.batchId, name: studentProfile.batchName },
    { includeGlobal: true }
  );
}
function isNotificationVisibleForAccount(notif, options) {
  const { role, uid, studentProfile, assignments = [], forms = [], announcements = [], sessions = [] } = options;
  if (role === "teacher") {
    return notif.recipientRole === "teacher" || notif.recipientRole === "all" && notif.type === "announcement";
  }
  if (notif.recipientRole === "teacher") return false;
  if (notif.recipientRole === "student") {
    const targetedToSomeoneElse = Boolean(notif.recipientUid || notif.recipientId);
    if (targetedToSomeoneElse) {
      const matchesUid = Boolean(uid && notif.recipientUid && notif.recipientUid === uid);
      const matchesStu = Boolean(
        studentProfile?.id && notif.recipientId && notif.recipientId === studentProfile.id
      );
      if (!matchesUid && !matchesStu) return false;
    }
  }
  if (notif.targetId) {
    if (notif.type === "assignment" || notif.type === "deadline" || notif.type === "revision") {
      const asgn = assignments.find((a) => a.id === notif.targetId);
      if (asgn && !matchesStudentClassScope(asgn, studentProfile)) return false;
    } else if (notif.type === "form") {
      const form = forms.find((f) => f.id === notif.targetId);
      if (form && !matchesStudentClassScope(form, studentProfile)) return false;
    } else if (notif.type === "announcement") {
      const ann = announcements.find((a) => a.id === notif.targetId);
      if (ann && !matchesStudentClassScope(ann, studentProfile)) return false;
    } else if (notif.type === "session") {
      const sess = sessions.find((s) => s.id === notif.targetId);
      if (sess && !matchesStudentClassScope(sess, studentProfile)) return false;
    }
  }
  return true;
}
function getAssignedStudents(assignment, students) {
  const activeStudents = students.filter((s) => s.status !== "inactive");
  if (assignment.targetStudentIds && assignment.targetStudentIds.length > 0) {
    const targetSet = new Set(assignment.targetStudentIds);
    return activeStudents.filter((s) => targetSet.has(s.id));
  }
  const normalizedBatchName = (assignment.batchName || "").trim().toLowerCase();
  const isGlobalBatch = assignment.batchId === "all" && (!normalizedBatchName || normalizedBatchName === "all batches" || normalizedBatchName === "all classes" || normalizedBatchName === "all");
  if (isGlobalBatch) return activeStudents;
  return activeStudents.filter(
    (s) => matchesClassScope(
      s,
      { id: assignment.batchId, name: assignment.batchName },
      { includeGlobal: false }
    )
  );
}
function normalizeBatchSlug(name) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
function matchesClassScope(item, target, options = {}) {
  if (!target) return true;
  const targetId = (target.id || "").trim();
  const targetName = (target.name || "").trim().toLowerCase();
  if (!targetId && !targetName) return true;
  const includeGlobal = options.includeGlobal !== false;
  const itemBatchId = (item.batchId || "").trim();
  const itemBatchName = (item.batchName || "").trim().toLowerCase();
  if (includeGlobal) {
    if (itemBatchId === "all" || itemBatchName === "all batches" || itemBatchName === "all classes" || itemBatchName === "all") {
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
function getStudentSubmissionStatus(assignment, submission, now = /* @__PURE__ */ new Date()) {
  if (submission) {
    if (submission.evaluationStatus === "approved") return "approved";
    if (submission.evaluationStatus === "revision_requested") return "revision_requested";
    if (submission.evaluationStatus === "reviewed") return "reviewed";
    return submission.isLate ? "late" : "submitted";
  }
  const nowMs = now.getTime();
  const startMs = new Date(assignment.startAt).getTime();
  const deadlineMs = new Date(assignment.deadlineAt).getTime();
  if (Number.isFinite(startMs) && nowMs < startMs) return "scheduled";
  if (Number.isFinite(deadlineMs) && nowMs > deadlineMs) return "overdue";
  return "pending";
}
function formatCountdown(deadlineIso, now = /* @__PURE__ */ new Date()) {
  const diff = new Date(deadlineIso).getTime() - now.getTime();
  if (!Number.isFinite(diff)) return "No deadline";
  if (diff <= 0) {
    const pastHours = Math.floor(Math.abs(diff) / (1e3 * 60 * 60));
    if (pastHours < 24) return `Closed ${pastHours}h ago`;
    const pastDays = Math.floor(pastHours / 24);
    return `Closed ${pastDays}d ago`;
  }
  const totalMinutes = Math.floor(diff / (1e3 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor(totalMinutes % (60 * 24) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}
function calculateProfileCompletion(profile) {
  const checks = [
    { key: "fullName", label: "Full name", ok: Boolean(profile.fullName?.trim() && profile.fullName.trim().length >= 2) },
    { key: "email", label: "Email address", ok: Boolean(profile.email?.trim() && profile.email.includes("@")) },
    { key: "whatsapp", label: "WhatsApp number", ok: Boolean(profile.whatsapp?.trim() && profile.whatsapp.replace(/\D/g, "").length >= 8) },
    { key: "course", label: "Course / program", ok: Boolean(profile.course?.trim()) },
    { key: "batchName", label: "Batch name", ok: Boolean(profile.batchName?.trim()) },
    { key: "batchNumber", label: "Batch number", ok: Boolean(profile.batchNumber?.trim()) },
    { key: "studentId", label: "Student ID", ok: Boolean(profile.studentId?.trim() && profile.studentId.trim().length >= 3) }
  ];
  const completedCount = checks.filter((c) => c.ok).length;
  const missingFields = checks.filter((c) => !c.ok).map((c) => c.label);
  const percentage = Math.round(completedCount / checks.length * 100);
  return { percentage, completedCount, totalRequired: checks.length, missingFields };
}
function validateSubmissionPayload(assignment, payload, now = /* @__PURE__ */ new Date()) {
  const errors = [];
  if (assignment.status !== "published") {
    errors.push("This assignment is not currently open for submissions.");
  }
  const nowMs = now.getTime();
  const startMs = new Date(assignment.startAt).getTime();
  const deadlineMs = new Date(assignment.deadlineAt).getTime();
  if (Number.isFinite(startMs) && nowMs < startMs - 864e5) {
    errors.push("This assignment has not opened yet.");
  }
  const isLate = Number.isFinite(deadlineMs) && nowMs > deadlineMs;
  if (isLate && assignment.latePolicy === "reject_late") {
    errors.push("The deadline has passed and late submissions are disabled for this assignment.");
  }
  if (!payload.projectTitle || payload.projectTitle.trim().length < 2) {
    errors.push("Project title must be at least 2 characters.");
  }
  if (!payload.projectDescription || payload.projectDescription.trim().length < 10) {
    errors.push("Please provide a short project description (at least 10 characters).");
  }
  if (assignment.requireGithub) {
    if (!payload.githubUrl?.trim()) {
      errors.push("A GitHub repository URL is required.");
    } else if (!isSafeExternalUrl(payload.githubUrl)) {
      errors.push("Please enter a valid http/https GitHub URL.");
    }
  } else if (payload.githubUrl?.trim() && !isSafeExternalUrl(payload.githubUrl)) {
    errors.push("GitHub URL must start with http:// or https://.");
  }
  if (assignment.requireLiveUrl) {
    if (!payload.liveUrl?.trim()) {
      errors.push("A live website/demo URL is required.");
    } else if (!isSafeExternalUrl(payload.liveUrl)) {
      errors.push("Please enter a valid http/https live demo URL.");
    }
  } else if (payload.liveUrl?.trim() && !isSafeExternalUrl(payload.liveUrl)) {
    errors.push("Live URL must start with http:// or https://.");
  }
  return { valid: errors.length === 0, errors, isLate };
}
function computeDashboardMetrics(students, assignments, submissions, forms, formResponses, sessions, batchFilter = "all", now = /* @__PURE__ */ new Date()) {
  const batchTarget = batchFilter === "all" ? null : { id: batchFilter, name: batchFilter };
  const dedupedSubs = deduplicateSubmissionsByStudentAndAssignment(submissions);
  const filteredStudents = !batchTarget ? students : students.filter((s) => matchesClassScope(s, batchTarget, { includeGlobal: false }));
  const filteredAssignments = !batchTarget ? assignments : assignments.filter((a) => matchesClassScope(a, batchTarget, { includeGlobal: false }));
  const assignedIdSet = new Set(filteredAssignments.map((a) => a.id));
  const studentIdSet = new Set(filteredStudents.map((s) => s.id));
  const filteredSubmissions = dedupedSubs.filter(
    (sub) => assignedIdSet.has(sub.assignmentId) && (!batchTarget || studentIdSet.has(sub.studentId))
  );
  const publishedAssignments = filteredAssignments.filter((a) => a.status === "published");
  const publishedIdSet = new Set(publishedAssignments.map((a) => a.id));
  const publishedSubmissions = filteredSubmissions.filter((sub) => publishedIdSet.has(sub.assignmentId));
  const activeAssignments = publishedAssignments.filter((a) => getAssignmentLifecycle(a, now) === "active").length;
  let totalExpected = 0;
  let unsubmittedSlots = 0;
  let overdueSlots = 0;
  for (const asgn of publishedAssignments) {
    const roster = getAssignedStudents(asgn, filteredStudents);
    totalExpected += roster.length;
    const isPastDeadline = new Date(asgn.deadlineAt).getTime() < now.getTime();
    for (const student of roster) {
      const hasSub = publishedSubmissions.some(
        (sub) => sub.assignmentId === asgn.id && sub.studentId === student.id
      );
      if (!hasSub) {
        unsubmittedSlots += 1;
        if (isPastDeadline) overdueSlots += 1;
      }
    }
  }
  const pendingReviews = filteredSubmissions.filter((s) => s.evaluationStatus === "pending_review").length;
  const totalSubmissions = filteredSubmissions.length;
  const submissionRate = totalExpected > 0 ? Math.min(100, Math.round(publishedSubmissions.length / totalExpected * 100)) : 0;
  const filteredFormIds = new Set(
    (!batchTarget ? forms : forms.filter((f) => matchesClassScope(f, batchTarget))).map((f) => f.id)
  );
  const formsResponses = formResponses.filter((r) => filteredFormIds.has(r.formId)).length;
  const upcomingPresentations = sessions.filter(
    (s) => s.type === "presentation" && s.status !== "completed" && (!batchTarget || matchesClassScope(s, batchTarget))
  ).length;
  const submittedOnTime = publishedSubmissions.filter((s) => !s.isLate).length;
  const submittedLate = publishedSubmissions.filter((s) => s.isLate).length;
  const submissionSplit = [
    { name: "On Time", value: submittedOnTime, color: "#2563EB" },
    { name: "Late", value: submittedLate, color: "#F59E0B" },
    { name: "Unsubmitted", value: Math.max(0, unsubmittedSlots - overdueSlots), color: "#64748B" },
    { name: "Overdue", value: overdueSlots, color: "#EF4444" }
  ].filter((item) => item.value > 0);
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthMap = /* @__PURE__ */ new Map();
  const touchMonth = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!monthMap.has(key)) {
      monthMap.set(key, {
        month: `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
        sortKey: d.getFullYear() * 12 + d.getMonth(),
        assignments: 0,
        submissions: 0
      });
    }
    return monthMap.get(key);
  };
  for (const a of filteredAssignments) {
    const bucket = touchMonth(a.createdAt || a.startAt);
    if (bucket) bucket.assignments += 1;
  }
  for (const s of filteredSubmissions) {
    const bucket = touchMonth(s.submittedAt);
    if (bucket) bucket.submissions += 1;
  }
  const monthlyActivity = Array.from(monthMap.values()).sort((a, b) => a.sortKey - b.sortKey).slice(-6).map(({ month, assignments: aCount, submissions: sCount }) => ({
    month,
    assignments: aCount,
    submissions: sCount
  }));
  const trendMap = /* @__PURE__ */ new Map();
  for (const sub of filteredSubmissions) {
    const d = new Date(sub.submittedAt);
    if (Number.isNaN(d.getTime())) continue;
    const dayKey = d.toISOString().slice(0, 10);
    if (!trendMap.has(dayKey)) {
      trendMap.set(dayKey, {
        label: `${monthNames[d.getMonth()]} ${d.getDate()}`,
        sortKey: d.getTime(),
        submissions: 0,
        reviewed: 0
      });
    }
    const point = trendMap.get(dayKey);
    point.submissions += 1;
    if (sub.evaluationStatus === "approved" || sub.evaluationStatus === "reviewed") {
      point.reviewed += 1;
    }
  }
  const trendSeries = Array.from(trendMap.values()).sort((a, b) => a.sortKey - b.sortKey).slice(-8).map(({ label, submissions: sCount, reviewed }) => ({ label, submissions: sCount, reviewed }));
  const batchNames = Array.from(new Set(filteredStudents.map((s) => s.batchName)));
  const batchPerformance = batchNames.map((bName) => {
    const bStudents = filteredStudents.filter((s) => s.batchName === bName);
    const bStudentIds = new Set(bStudents.map((s) => s.id));
    const bAssigns = publishedAssignments.filter((a) => a.batchName === bName || a.batchId === "all");
    const bSubs = filteredSubmissions.filter((s) => bStudentIds.has(s.studentId));
    const scored = bSubs.filter((s) => typeof s.marks === "number");
    let avgScore = 0;
    if (scored.length > 0) {
      const pctSum = scored.reduce((acc, s) => {
        const asgn = assignments.find((a) => a.id === s.assignmentId);
        const max = asgn?.maxMarks || 100;
        return acc + (s.marks ?? 0) / max * 100;
      }, 0);
      avgScore = Math.round(pctSum / scored.length);
    }
    const expected = bAssigns.length * bStudents.length;
    const rate = expected > 0 ? Math.min(100, Math.round(bSubs.length / expected * 100)) : 0;
    return {
      batch: bName.length > 18 ? `${bName.slice(0, 16)}\u2026` : bName,
      avgScore,
      submissionRate: rate
    };
  });
  return {
    totalStudents: filteredStudents.length,
    activeAssignments,
    totalSubmissions,
    pendingReviews,
    unsubmittedSlots,
    overdueSlots,
    formsResponses,
    upcomingPresentations,
    submissionRate,
    submissionSplit,
    monthlyActivity,
    trendSeries,
    batchPerformance
  };
}
function computeStudentAnalytics(students, assignments, submissions) {
  const published = assignments.filter((a) => a.status === "published");
  const dedupedSubs = deduplicateSubmissionsByStudentAndAssignment(submissions);
  return students.map((stu) => {
    const assigned = published.filter((a) => matchesStudentClassScope(a, stu));
    const assignedIds = new Set(assigned.map((a) => a.id));
    const stuSubs = dedupedSubs.filter(
      (sub) => (sub.studentId === stu.id || stu.uid && sub.studentUid === stu.uid) && assignedIds.has(sub.assignmentId)
    );
    const uniqueSubmittedIds = new Set(stuSubs.map((s) => s.assignmentId));
    const submittedCount = uniqueSubmittedIds.size;
    const assignedCount = assigned.length;
    const onTimeCount = stuSubs.filter((s) => !s.isLate).length;
    const lateCount = stuSubs.filter((s) => s.isLate).length;
    const checkedCount = stuSubs.filter((s) => Boolean(s.checked) || s.evaluationStatus === "approved" || s.evaluationStatus === "reviewed").length;
    const graded = stuSubs.filter((s) => typeof s.marks === "number");
    let avgScorePct = null;
    if (graded.length > 0) {
      const pctSum = graded.reduce((acc, s) => {
        const asgn = assignments.find((a) => a.id === s.assignmentId);
        const max = asgn?.maxMarks || 100;
        return acc + Math.min(100, Math.round((s.marks ?? 0) / max * 100));
      }, 0);
      avgScorePct = Math.round(pctSum / graded.length);
    }
    const completionPct = assignedCount > 0 ? Math.min(100, Math.round(submittedCount / assignedCount * 100)) : 0;
    let standing = "On Track";
    if (completionPct >= 85 && (avgScorePct === null || avgScorePct >= 80)) {
      standing = "Excellent";
    } else if (completionPct >= 60 && (avgScorePct === null || avgScorePct >= 60)) {
      standing = "On Track";
    } else if (completionPct >= 30) {
      standing = "Needs Attention";
    } else {
      standing = "At Risk";
    }
    return {
      studentId: stu.id,
      rollNo: stu.studentId,
      fullName: stu.fullName,
      email: stu.email,
      batchName: stu.batchName,
      status: stu.status,
      assignedCount,
      submittedCount,
      onTimeCount,
      lateCount,
      checkedCount,
      gradedCount: graded.length,
      completionPct,
      avgScorePct,
      standing
    };
  });
}
function groupAssignmentsByYearMonth(assignments) {
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  const years = /* @__PURE__ */ new Map();
  for (const a of assignments) {
    const d = new Date(a.deadlineAt || a.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const y = d.getFullYear();
    const m = d.getMonth();
    if (!years.has(y)) years.set(y, /* @__PURE__ */ new Map());
    const yMap = years.get(y);
    if (!yMap.has(m)) yMap.set(m, []);
    yMap.get(m).push(a);
  }
  return Array.from(years.entries()).sort((a, b) => b[0] - a[0]).map(([year, mMap]) => ({
    year,
    months: Array.from(mMap.entries()).sort((a, b) => b[0] - a[0]).map(([monthIndex, list]) => ({
      monthIndex,
      monthLabel: monthNames[monthIndex],
      assignments: list.sort(
        (x, y) => new Date(y.deadlineAt).getTime() - new Date(x.deadlineAt).getTime()
      )
    }))
  }));
}
function csvEscape(value) {
  const raw = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
function downloadCsv(filename, headers, rows) {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(","))
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
function parseCsvStudents(csvText) {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const splitCsvLine = (line) => {
    const out = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };
  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const idx = (names) => headers.findIndex((h) => names.includes(h));
  const nameIdx = idx(["fullname", "name", "studentname"]);
  const emailIdx = idx(["email", "emailaddress"]);
  const idIdx = idx(["studentid", "id", "rollno", "rollnumber"]);
  const courseIdx = idx(["course", "program"]);
  const batchIdx = idx(["batch", "batchname"]);
  const batchNumIdx = idx(["batchnumber", "batchno"]);
  const waIdx = idx(["whatsapp", "phone", "mobile"]);
  const cityIdx = idx(["city", "location"]);
  if (nameIdx === -1 || emailIdx === -1) return [];
  const parsed = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const fullName = cols[nameIdx]?.trim();
    const email = cols[emailIdx]?.trim();
    if (!fullName || !email || !email.includes("@")) continue;
    parsed.push({
      fullName,
      email,
      studentId: cols[idIdx]?.trim() || `SMIT-${Date.now().toString().slice(-4)}-${i}`,
      course: cols[courseIdx]?.trim() || "Web & Mobile App Development",
      batchName: cols[batchIdx]?.trim() || "All Batches",
      batchNumber: cols[batchNumIdx]?.trim() || "12",
      whatsapp: cols[waIdx]?.trim() || "+92 300 0000000",
      city: cols[cityIdx]?.trim() || void 0
    });
  }
  return parsed;
}
function formatShortDate(iso) {
  if (!iso) return "\u2014";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "\u2014";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function formatDateTime(iso) {
  if (!iso) return "\u2014";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "\u2014";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}
const DEVELOPER_ADMIN_EMAIL = "malikabubakkar523@gmail.com";
function isDeveloperAdminEmail(email) {
  if (!email) return false;
  return email.trim().toLowerCase() === DEVELOPER_ADMIN_EMAIL;
}
function filterVisibleStaffAdmins(staff) {
  return staff.filter((member) => !isDeveloperAdminEmail(member.email));
}
function getUniqueFormUrl(formId, origin) {
  const cleanId = encodeURIComponent((formId || "").trim());
  const path = `/?form=${cleanId}`;
  if (origin && origin.trim()) {
    return `${origin.replace(/\/+$/, "")}${path}`;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return path;
}
function isSafeFormLink(raw) {
  if (!raw || !raw.trim()) return false;
  const trimmed = raw.trim();
  if (/^\/\?form=[a-zA-Z0-9_%-]+$/.test(trimmed)) return true;
  return isSafeExternalUrl(trimmed);
}
function extractSafeFormIdFromUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  const relMatch = /^\/\?form=([a-zA-Z0-9_%-]+)$/.exec(trimmed);
  if (relMatch) {
    try {
      const decoded = decodeURIComponent(relMatch[1]);
      return /^[a-zA-Z0-9_-]{1,128}$/.test(decoded) ? decoded : void 0;
    } catch {
      return void 0;
    }
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return void 0;
    const formParam = parsed.searchParams.get("form");
    if (formParam && /^[a-zA-Z0-9_-]{1,128}$/.test(formParam)) {
      return formParam;
    }
  } catch {
    return void 0;
  }
  return void 0;
}
function parseTextSegmentsWithSafeLinks(text) {
  if (!text) return [];
  const urlPattern = /(?:https?:\/\/[^\s<>"'`]+|\/\?form=[a-zA-Z0-9_%-]+)/gi;
  const segments = [];
  let lastIndex = 0;
  let match;
  while ((match = urlPattern.exec(text)) !== null) {
    const start = match.index;
    if (start > lastIndex) {
      segments.push({ kind: "text", value: text.slice(lastIndex, start) });
    }
    let rawToken = match[0];
    let trailing = "";
    while (rawToken.length > 0 && /[.,!?;:)\]]$/.test(rawToken)) {
      const tailChar = rawToken.slice(-1);
      if (tailChar === ")" && rawToken.includes("(")) break;
      trailing = tailChar + trailing;
      rawToken = rawToken.slice(0, -1);
    }
    if (rawToken && isSafeFormLink(rawToken)) {
      const formId = extractSafeFormIdFromUrl(rawToken);
      segments.push({
        kind: "link",
        value: rawToken,
        href: rawToken,
        ...formId ? { formId } : {}
      });
    } else if (rawToken) {
      segments.push({ kind: "text", value: rawToken });
    }
    if (trailing) {
      segments.push({ kind: "text", value: trailing });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ kind: "text", value: text.slice(lastIndex) });
  }
  return segments;
}
export {
  DEVELOPER_ADMIN_EMAIL,
  calculateProfileCompletion,
  computeDashboardMetrics,
  computeStudentAnalytics,
  csvEscape,
  deduplicateSubmissionsByStudentAndAssignment,
  downloadCsv,
  extractSafeFormIdFromUrl,
  filterVisibleStaffAdmins,
  formatCountdown,
  formatDateTime,
  formatShortDate,
  getAssignedStudents,
  getAssignmentLifecycle,
  getStudentSubmissionStatus,
  getUniqueFormUrl,
  groupAssignmentsByYearMonth,
  isAssignmentDeadlineOver,
  isDeveloperAdminEmail,
  isGlobalBatchTarget,
  isNotificationVisibleForAccount,
  isSafeExternalUrl,
  isSafeFormLink,
  matchesClassScope,
  matchesStudentClassScope,
  normalizeBatchSlug,
  normalizeUrl,
  parseCsvStudents,
  parseTextSegmentsWithSafeLinks,
  resolveNotificationTarget,
  sortAssignmentsNewestFirst,
  splitCurrentAndHistoryAssignments,
  stripUndefined,
  validateSubmissionPayload
};
