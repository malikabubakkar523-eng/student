import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateProfileCompletion,
  computeDashboardMetrics,
  computeStudentAnalytics,
  csvEscape,
  deduplicateSubmissionsByStudentAndAssignment,
  DEVELOPER_ADMIN_EMAIL,
  extractSafeFormIdFromUrl,
  filterVisibleStaffAdmins,
  getAssignedStudents,
  getAssignmentLifecycle,
  getStudentSubmissionStatus,
  getUniqueFormUrl,
  groupAssignmentsByYearMonth,
  isAssignmentDeadlineOver,
  isDeveloperAdminEmail,
  isNotificationVisibleForAccount,
  isSafeExternalUrl,
  isSafeFormLink,
  matchesClassScope,
  matchesStudentClassScope,
  normalizeBatchSlug,
  parseCsvStudents,
  parseTextSegmentsWithSafeLinks,
  resolveNotificationTarget,
  sortAssignmentsNewestFirst,
  splitCurrentAndHistoryAssignments,
  stripUndefined,
  validateSubmissionPayload
} from "./academicLogic.js";
import {
  formatFileSizeLabel,
  isSafeAnnouncementFileUrl,
  isSafeImageDataOrUrl,
  MAX_ANNOUNCEMENT_FILE_BYTES,
  validateAnnouncementFile
} from "./security.js";
const now = /* @__PURE__ */ new Date("2026-12-28T12:00:00.000Z");
test("stripUndefined removes undefined fields recursively without altering valid data", () => {
  const cleaned = stripUndefined({
    id: "form_1",
    bannerUrl: void 0,
    nested: { a: 1, b: void 0, c: "" },
    questions: [{ id: "q1", label: "Name", imageUrl: void 0, options: ["A", void 0] }]
  });
  assert.equal("bannerUrl" in cleaned, false);
  assert.equal("b" in cleaned.nested, false);
  assert.equal(cleaned.nested.c, "");
  assert.equal("imageUrl" in cleaned.questions[0], false);
  assert.deepEqual(cleaned.questions[0].options, ["A"]);
});
test("isSafeExternalUrl accepts http/https and rejects javascript/data", () => {
  assert.equal(isSafeExternalUrl("https://github.com/smit/demo"), true);
  assert.equal(isSafeExternalUrl("http://localhost:3000"), true);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalUrl("data:text/html,<script>"), false);
  assert.equal(isSafeExternalUrl(""), false);
});
test("getAssignmentLifecycle evaluates draft, scheduled, active, closed, archived accurately", () => {
  assert.equal(
    getAssignmentLifecycle(
      { status: "draft", startAt: "2026-12-20T00:00:00Z", deadlineAt: "2026-12-30T00:00:00Z" },
      now
    ),
    "draft"
  );
  assert.equal(
    getAssignmentLifecycle(
      { status: "published", startAt: "2026-12-29T00:00:00Z", deadlineAt: "2027-01-05T00:00:00Z" },
      now
    ),
    "scheduled"
  );
  assert.equal(
    getAssignmentLifecycle(
      { status: "published", startAt: "2026-12-20T00:00:00Z", deadlineAt: "2026-12-30T00:00:00Z" },
      now
    ),
    "active"
  );
  assert.equal(
    getAssignmentLifecycle(
      { status: "published", startAt: "2026-12-01T00:00:00Z", deadlineAt: "2026-12-20T00:00:00Z" },
      now
    ),
    "closed"
  );
  assert.equal(
    getAssignmentLifecycle(
      { status: "archived", startAt: "2026-12-01T00:00:00Z", deadlineAt: "2026-12-20T00:00:00Z" },
      now
    ),
    "archived"
  );
});
test("getStudentSubmissionStatus computes overdue, pending, late, and approved accurately", () => {
  const closedAsgn = { status: "published", startAt: "2026-12-01T00:00:00Z", deadlineAt: "2026-12-20T00:00:00Z" };
  const activeAsgn = { status: "published", startAt: "2026-12-20T00:00:00Z", deadlineAt: "2027-01-05T00:00:00Z" };
  assert.equal(getStudentSubmissionStatus(closedAsgn, void 0, now), "overdue");
  assert.equal(getStudentSubmissionStatus(activeAsgn, void 0, now), "pending");
  const lateSub = {
    id: "sub1",
    assignmentId: "a1",
    studentId: "s1",
    studentName: "Ali",
    projectTitle: "Portfolio",
    projectDescription: "Responsive app built with React.",
    attachments: [],
    submittedAt: "2026-12-22T00:00:00Z",
    isLate: true,
    version: 1,
    versions: [],
    evaluationStatus: "pending_review"
  };
  assert.equal(getStudentSubmissionStatus(closedAsgn, lateSub, now), "late");
  assert.equal(
    getStudentSubmissionStatus(closedAsgn, { ...lateSub, evaluationStatus: "approved" }, now),
    "approved"
  );
});
test("validateSubmissionPayload enforces late policy and required URLs", () => {
  const strictAsgn = {
    status: "published",
    startAt: "2026-12-01T00:00:00Z",
    deadlineAt: "2026-12-20T00:00:00Z",
    latePolicy: "reject_late",
    requireGithub: true,
    requireLiveUrl: true
  };
  const result = validateSubmissionPayload(
    strictAsgn,
    { projectTitle: "App", projectDescription: "Built with Next and TS", githubUrl: "", liveUrl: "javascript:bad" },
    now
  );
  assert.equal(result.valid, false);
  assert.equal(result.isLate, true);
  assert.ok(result.errors.some((e) => e.includes("late submissions are disabled")));
  assert.ok(result.errors.some((e) => e.includes("GitHub")));
});
test("calculateProfileCompletion tracks required fields accurately", () => {
  const partial = calculateProfileCompletion({
    fullName: "Ayesha Khan",
    email: "ayesha@smit.edu",
    whatsapp: "+92 300 1234567"
  });
  assert.equal(partial.completedCount, 3);
  assert.equal(partial.totalRequired, 7);
  assert.ok(partial.missingFields.includes("Student ID"));
  const complete = calculateProfileCompletion({
    fullName: "Ayesha Khan",
    email: "ayesha@smit.edu",
    whatsapp: "+92 300 1234567",
    course: "Web & Mobile",
    batchName: "WMA Batch 12",
    batchNumber: "12",
    studentId: "SMIT-1201"
  });
  assert.equal(complete.percentage, 100);
  assert.equal(complete.missingFields.length, 0);
});
test("computeDashboardMetrics calculates metrics strictly from real records", () => {
  const students = [
    {
      id: "s1",
      studentId: "SMIT-101",
      fullName: "A",
      email: "a@smit.edu",
      whatsapp: "12345678",
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 1",
      batchNumber: "1",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-10-01T00:00:00Z"
    },
    {
      id: "s2",
      studentId: "SMIT-102",
      fullName: "B",
      email: "b@smit.edu",
      whatsapp: "12345678",
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 1",
      batchNumber: "1",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-10-02T00:00:00Z"
    }
  ];
  const assignments = [
    {
      id: "a1",
      title: "Task 1",
      summary: "",
      instructions: "",
      requirements: [],
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 1",
      targetStudentIds: [],
      projectType: "Web",
      startAt: "2026-12-20T00:00:00Z",
      deadlineAt: "2027-01-05T00:00:00Z",
      timezone: "Asia/Karachi",
      maxMarks: 100,
      rubric: [],
      allowedFileTypes: [],
      maxFileSizeMb: 10,
      requireGithub: true,
      requireLiveUrl: false,
      attachments: [],
      latePolicy: "allow_late",
      allowResubmission: true,
      status: "published",
      createdBy: "t1",
      createdAt: "2026-12-20T00:00:00Z"
    }
  ];
  const submissions = [
    {
      id: "sub1",
      assignmentId: "a1",
      studentId: "s1",
      studentName: "A",
      projectTitle: "P1",
      projectDescription: "Full stack project description",
      attachments: [],
      submittedAt: "2026-12-25T10:00:00Z",
      isLate: false,
      version: 1,
      versions: [],
      evaluationStatus: "pending_review"
    }
  ];
  const forms = [];
  const formResponses = [];
  const sessions = [];
  const metrics = computeDashboardMetrics(students, assignments, submissions, forms, formResponses, sessions, "all", now);
  assert.equal(metrics.totalStudents, 2);
  assert.equal(metrics.activeAssignments, 1);
  assert.equal(metrics.totalSubmissions, 1);
  assert.equal(metrics.unsubmittedSlots, 1);
  assert.equal(metrics.pendingReviews, 1);
  assert.equal(metrics.submissionRate, 50);
});
test("groupAssignmentsByYearMonth sorts descending by year and month", () => {
  const sample = [
    { id: "1", deadlineAt: "2026-10-15T00:00:00Z", createdAt: "2026-10-01T00:00:00Z" },
    { id: "2", deadlineAt: "2026-12-10T00:00:00Z", createdAt: "2026-12-01T00:00:00Z" },
    { id: "3", deadlineAt: "2025-11-20T00:00:00Z", createdAt: "2025-11-01T00:00:00Z" }
  ];
  const grouped = groupAssignmentsByYearMonth(sample);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].year, 2026);
  assert.equal(grouped[0].months[0].monthLabel, "December");
  assert.equal(grouped[1].year, 2025);
});
test("sortAssignmentsNewestFirst places latest assignments on top and isAssignmentDeadlineOver tracks expiration", () => {
  const list = [
    { id: "old", createdAt: "2026-12-01T00:00:00Z", startAt: "2026-12-01T00:00:00Z", deadlineAt: "2026-12-20T00:00:00Z" },
    { id: "new", createdAt: "2026-12-27T00:00:00Z", startAt: "2026-12-27T00:00:00Z", deadlineAt: "2027-01-05T00:00:00Z" }
  ];
  const sorted = sortAssignmentsNewestFirst(list);
  assert.equal(sorted[0].id, "new");
  assert.equal(sorted[1].id, "old");
  assert.equal(isAssignmentDeadlineOver(list[0], now), true);
  assert.equal(isAssignmentDeadlineOver(list[1], now), false);
});
test("csvEscape neutralizes formula injection and parseCsvStudents imports valid rows", () => {
  assert.equal(csvEscape("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvEscape('Hello, "World"'), '"Hello, ""World"""');
  const rows = parseCsvStudents(
    "Full Name,Email,Student ID,Course,Batch,WhatsApp\nHamza Ali,hamza@smit.edu,SMIT-900,AI,AI Batch 4,+923001112233"
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].fullName, "Hamza Ali");
  assert.equal(rows[0].studentId, "SMIT-900");
});
test("computeStudentAnalytics calculates per-student percentages, graded scores, and standing", () => {
  const students = [
    {
      id: "s1",
      studentId: "SMIT-101",
      fullName: "Ayesha",
      email: "a@smit.edu",
      whatsapp: "12345678",
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 5",
      batchNumber: "5",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-10-01T00:00:00Z"
    },
    {
      id: "s2",
      studentId: "SMIT-102",
      fullName: "Bilal",
      email: "b@smit.edu",
      whatsapp: "12345678",
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 5",
      batchNumber: "5",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-10-02T00:00:00Z"
    }
  ];
  const assignments = [
    {
      id: "a1",
      title: "Task 1",
      summary: "",
      instructions: "",
      requirements: [],
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 5",
      targetStudentIds: [],
      projectType: "Web",
      startAt: "2026-12-20T00:00:00Z",
      deadlineAt: "2027-01-05T00:00:00Z",
      timezone: "Asia/Karachi",
      maxMarks: 100,
      rubric: [],
      allowedFileTypes: [],
      maxFileSizeMb: 10,
      requireGithub: true,
      requireLiveUrl: false,
      attachments: [],
      latePolicy: "allow_late",
      allowResubmission: true,
      status: "published",
      createdBy: "t1",
      createdAt: "2026-12-20T00:00:00Z"
    },
    {
      id: "a2",
      title: "Task 2",
      summary: "",
      instructions: "",
      requirements: [],
      course: "WMA",
      batchId: "b1",
      batchName: "Batch 5",
      targetStudentIds: [],
      projectType: "Web",
      startAt: "2026-12-22T00:00:00Z",
      deadlineAt: "2027-01-08T00:00:00Z",
      timezone: "Asia/Karachi",
      maxMarks: 50,
      rubric: [],
      allowedFileTypes: [],
      maxFileSizeMb: 10,
      requireGithub: true,
      requireLiveUrl: false,
      attachments: [],
      latePolicy: "allow_late",
      allowResubmission: true,
      status: "published",
      createdBy: "t1",
      createdAt: "2026-12-22T00:00:00Z"
    }
  ];
  const submissions = [
    {
      id: "sub1",
      assignmentId: "a1",
      studentId: "s1",
      studentName: "Ayesha",
      projectTitle: "P1",
      projectDescription: "Full stack project description",
      attachments: [],
      submittedAt: "2026-12-25T10:00:00Z",
      isLate: false,
      version: 1,
      versions: [],
      evaluationStatus: "approved",
      marks: 90,
      checked: true
    },
    {
      id: "sub2",
      assignmentId: "a2",
      studentId: "s1",
      studentName: "Ayesha",
      projectTitle: "P2",
      projectDescription: "Second project description",
      attachments: [],
      submittedAt: "2026-12-26T10:00:00Z",
      isLate: true,
      version: 1,
      versions: [],
      evaluationStatus: "reviewed",
      marks: 40
    }
  ];
  const rows = computeStudentAnalytics(students, assignments, submissions);
  const ayesha = rows.find((r) => r.studentId === "s1");
  const bilal = rows.find((r) => r.studentId === "s2");
  assert.equal(ayesha.assignedCount, 2);
  assert.equal(ayesha.submittedCount, 2);
  assert.equal(ayesha.completionPct, 100);
  assert.equal(ayesha.avgScorePct, 85);
  assert.equal(ayesha.standing, "Excellent");
  assert.equal(bilal.submittedCount, 0);
  assert.equal(bilal.completionPct, 0);
  assert.equal(bilal.avgScorePct, null);
  assert.equal(bilal.standing, "At Risk");
});
test("resolveNotificationTarget routes student and teacher notifications to exact destinations", () => {
  assert.deepEqual(
    resolveNotificationTarget({ type: "assignment", targetId: "asgn_1" }, "student"),
    { portal: "student", page: "assignments", targetId: "asgn_1" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "revision", targetId: "asgn_2" }, "student"),
    { portal: "student", page: "assignments", targetId: "asgn_2" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "grade", targetId: "asgn_1" }, "student"),
    { portal: "student", page: "results", targetId: "asgn_1" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "form", targetId: "form_1" }, "student"),
    { portal: "student", page: "forms", targetId: "form_1", shareFormId: "form_1" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "announcement", targetId: "ann_1" }, "student"),
    { portal: "student", page: "announcements", targetId: "ann_1" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "session", targetId: "legacy" }, "student"),
    { portal: "student", page: "dashboard", targetId: "legacy" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "submission", targetId: "asgn_1" }, "teacher"),
    { portal: "teacher", page: "submitted_assignments", targetId: "asgn_1" }
  );
  assert.deepEqual(
    resolveNotificationTarget({ type: "announcement", targetId: "ann_1" }, "teacher"),
    { portal: "teacher", page: "announcements", targetId: "ann_1" }
  );
});
test("matchesClassScope isolates class data while respecting global broadcasts and case-insensitive batch names", () => {
  const cls = { id: "batch_morning_a", name: "Batch 5 Morning" };
  assert.equal(normalizeBatchSlug("Batch 5 Morning!"), "batch_5_morning");
  assert.equal(matchesClassScope({ batchId: "batch_morning_a", batchName: "Other" }, cls), true);
  assert.equal(matchesClassScope({ batchId: "custom", batchName: "  batch 5 morning " }, cls), true);
  assert.equal(matchesClassScope({ batchId: "batch_evening", batchName: "Batch 6 Evening" }, cls), false);
  assert.equal(matchesClassScope({ batchId: "all", batchName: "All Batches" }, cls), true);
  assert.equal(matchesClassScope({ batchId: "all", batchName: "All Batches" }, cls, { includeGlobal: false }), false);
  assert.equal(matchesClassScope({ batchId: "batch_evening", batchName: "Batch 6 Evening" }, null), true);
});
test("getAssignedStudents strictly isolates students to the assignment class and never leaks other classes", () => {
  const roster = [
    {
      id: "stu_a",
      studentId: "SMIT-A1",
      fullName: "Ali",
      email: "ali@smit.edu",
      whatsapp: "111",
      course: "WMA",
      batchId: "batch_5",
      batchName: "Batch 5",
      batchNumber: "5",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-09-01T00:00:00Z"
    },
    {
      id: "stu_a_case",
      studentId: "SMIT-A2",
      fullName: "Sara",
      email: "sara@smit.edu",
      whatsapp: "222",
      course: "WMA",
      batchId: "batch_batch_5",
      batchName: "  batch 5 ",
      batchNumber: "5",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-09-01T00:00:00Z"
    },
    {
      id: "stu_b",
      studentId: "SMIT-B1",
      fullName: "Zain",
      email: "zain@smit.edu",
      whatsapp: "333",
      course: "AI",
      batchId: "batch_6",
      batchName: "Batch 6",
      batchNumber: "6",
      status: "active",
      profileCompleted: true,
      enrolledAt: "2026-09-01T00:00:00Z"
    },
    {
      id: "stu_inactive",
      studentId: "SMIT-A3",
      fullName: "Inactive",
      email: "in@smit.edu",
      whatsapp: "444",
      course: "WMA",
      batchId: "batch_5",
      batchName: "Batch 5",
      batchNumber: "5",
      status: "inactive",
      profileCompleted: true,
      enrolledAt: "2026-09-01T00:00:00Z"
    }
  ];
  const batch5Assigned = getAssignedStudents(
    { batchId: "batch_5", batchName: "Batch 5", targetStudentIds: [] },
    roster
  );
  assert.deepEqual(batch5Assigned.map((s) => s.id), ["stu_a", "stu_a_case"]);
  const batch6Assigned = getAssignedStudents(
    { batchId: "batch_6", batchName: "Batch 6", targetStudentIds: [] },
    roster
  );
  assert.deepEqual(batch6Assigned.map((s) => s.id), ["stu_b"]);
});
test("splitCurrentAndHistoryAssignments keeps active cycle assignments in current and closed/archived in history", () => {
  const sample = [
    { id: "draft_1", status: "draft", startAt: "2026-12-27T00:00:00Z", deadlineAt: "2027-01-10T00:00:00Z", createdAt: "2026-12-27T00:00:00Z" },
    { id: "active_1", status: "published", startAt: "2026-12-25T00:00:00Z", deadlineAt: "2027-01-05T00:00:00Z", createdAt: "2026-12-25T00:00:00Z" },
    { id: "closed_1", status: "published", startAt: "2026-12-01T00:00:00Z", deadlineAt: "2026-12-22T00:00:00Z", createdAt: "2026-12-01T00:00:00Z" },
    { id: "arch_1", status: "archived", startAt: "2026-10-01T00:00:00Z", deadlineAt: "2026-10-20T00:00:00Z", createdAt: "2026-10-01T00:00:00Z" }
  ];
  const split = splitCurrentAndHistoryAssignments(sample, now);
  assert.deepEqual(split.current.map((a) => a.id), ["active_1"]);
  assert.deepEqual(split.history.map((a) => a.id), ["closed_1", "arch_1"]);
});
test("matchesStudentClassScope blocks class leaks even when studentProfile is missing", () => {
  const batch5Asgn = { batchId: "batch_5", batchName: "Batch 5", targetStudentIds: [] };
  const batch6Asgn = { batchId: "batch_6", batchName: "Batch 6", targetStudentIds: [] };
  const globalAsgn = { batchId: "all", batchName: "All Batches", targetStudentIds: [] };
  const targetedAsgn = { batchId: "batch_5", batchName: "Batch 5", targetStudentIds: ["stu_1"] };
  assert.equal(matchesStudentClassScope(batch5Asgn, null), false);
  assert.equal(matchesStudentClassScope(batch6Asgn, null), false);
  assert.equal(matchesStudentClassScope(globalAsgn, null), true);
  const stu5 = { id: "stu_1", batchId: "batch_5", batchName: "Batch 5" };
  const stuOther = { id: "stu_2", batchId: "batch_5", batchName: "Batch 5" };
  assert.equal(matchesStudentClassScope(batch5Asgn, stu5), true);
  assert.equal(matchesStudentClassScope(batch6Asgn, stu5), false);
  assert.equal(matchesStudentClassScope(globalAsgn, stu5), true);
  assert.equal(matchesStudentClassScope(targetedAsgn, stu5), true);
  assert.equal(matchesStudentClassScope(targetedAsgn, stuOther), false);
});
test("deduplicateSubmissionsByStudentAndAssignment keeps latest version per student & assignment", () => {
  const subs = [
    {
      id: "sub_old",
      assignmentId: "a1",
      studentId: "s1",
      studentName: "Ali",
      projectTitle: "v1",
      projectDescription: "desc",
      attachments: [],
      submittedAt: "2026-12-25T10:00:00Z",
      isLate: false,
      version: 1,
      versions: [],
      evaluationStatus: "pending_review"
    },
    {
      id: "sub_new",
      assignmentId: "a1",
      studentId: "s1",
      studentName: "Ali",
      projectTitle: "v2",
      projectDescription: "desc updated",
      attachments: [],
      submittedAt: "2026-12-26T10:00:00Z",
      isLate: false,
      version: 2,
      versions: [],
      evaluationStatus: "approved"
    },
    {
      id: "sub_other",
      assignmentId: "a2",
      studentId: "s1",
      studentName: "Ali",
      projectTitle: "Task 2",
      projectDescription: "desc 2",
      attachments: [],
      submittedAt: "2026-12-26T12:00:00Z",
      isLate: false,
      version: 1,
      versions: [],
      evaluationStatus: "pending_review"
    }
  ];
  const deduped = deduplicateSubmissionsByStudentAndAssignment(subs);
  assert.equal(deduped.length, 2);
  assert.equal(deduped.find((s) => s.assignmentId === "a1")?.id, "sub_new");
});
test("isNotificationVisibleForAccount filters student notifications strictly by class target", () => {
  const assignments = [
    { id: "a_b6", batchId: "batch_6", batchName: "Batch 6", targetStudentIds: [] },
    { id: "a_b5", batchId: "batch_5", batchName: "Batch 5", targetStudentIds: [] }
  ];
  const notifB6 = {
    id: "n1",
    title: "New Batch 6",
    message: "msg",
    type: "assignment",
    recipientRole: "all",
    targetId: "a_b6",
    read: false,
    createdAt: "2026-12-28T00:00:00Z"
  };
  const notifB5 = {
    id: "n2",
    title: "New Batch 5",
    message: "msg",
    type: "assignment",
    recipientRole: "all",
    targetId: "a_b5",
    read: false,
    createdAt: "2026-12-28T00:00:00Z"
  };
  const stu5 = { id: "stu_1", batchId: "batch_5", batchName: "Batch 5" };
  assert.equal(
    isNotificationVisibleForAccount(notifB6, { role: "student", uid: "u1", studentProfile: stu5, assignments }),
    false
  );
  assert.equal(
    isNotificationVisibleForAccount(notifB5, { role: "student", uid: "u1", studentProfile: stu5, assignments }),
    true
  );
});
test("getUniqueFormUrl builds deterministic shareable URLs and isSafeFormLink validates allowed paths", () => {
  assert.equal(getUniqueFormUrl("form_abc_123", "https://smit.edu/"), "https://smit.edu/?form=form_abc_123");
  assert.equal(getUniqueFormUrl("form with space", "https://smit.edu"), "https://smit.edu/?form=form%20with%20space");
  assert.equal(isSafeFormLink("/?form=form_abc_123"), true);
  assert.equal(isSafeFormLink("https://smit.edu/?form=form_abc_123"), true);
  assert.equal(isSafeFormLink("javascript:alert(1)"), false);
  assert.equal(isSafeFormLink("/admin?evil=1"), false);
  assert.equal(isSafeFormLink(""), false);
});
test("isDeveloperAdminEmail and filterVisibleStaffAdmins hide the developer admin from staff lists while preserving regular staff", () => {
  assert.equal(isDeveloperAdminEmail(DEVELOPER_ADMIN_EMAIL), true);
  assert.equal(isDeveloperAdminEmail("  MalikAbubakkar523@GMAIL.com "), true);
  assert.equal(isDeveloperAdminEmail("tatheer@smit.edu"), false);
  const staff = [
    { id: "1", email: "tatheer@smit.edu", fullName: "Sir Tatheer", staffRole: "admin", title: "Instructor", status: "active", createdAt: "2026-01-01T00:00:00Z" },
    { id: "2", email: DEVELOPER_ADMIN_EMAIL, fullName: "Dev Admin", staffRole: "admin", title: "Developer", status: "active", createdAt: "2026-01-01T00:00:00Z" },
    { id: "3", email: "shaheer@smit.edu", fullName: "Sir Shaheer", staffRole: "co_instructor", title: "Lead", status: "active", createdAt: "2026-01-01T00:00:00Z" }
  ];
  const visible = filterVisibleStaffAdmins(staff);
  assert.deepEqual(visible.map((s) => s.email), ["tatheer@smit.edu", "shaheer@smit.edu"]);
});
test("validateAnnouncementFile allows safe PDF/docs within cap and blocks executable or oversized files", () => {
  const validPdf = validateAnnouncementFile({ name: "syllabus.pdf", size: 120 * 1024, type: "application/pdf" });
  assert.equal(validPdf.ok, true);
  assert.equal(validPdf.normalizedMime, "application/pdf");
  const validDocx = validateAnnouncementFile({ name: "notes.docx", size: 40 * 1024, type: "" });
  assert.equal(validDocx.ok, true);
  const blockedHtml = validateAnnouncementFile({ name: "payload.html", size: 512, type: "text/html" });
  assert.equal(blockedHtml.ok, false);
  const blockedSvg = validateAnnouncementFile({ name: "icon.svg", size: 512, type: "image/svg+xml" });
  assert.equal(blockedSvg.ok, false);
  const tooLarge = validateAnnouncementFile({
    name: "video.pdf",
    size: MAX_ANNOUNCEMENT_FILE_BYTES + 1,
    type: "application/pdf"
  });
  assert.equal(tooLarge.ok, false);
});
test("isSafeAnnouncementFileUrl, isSafeImageDataOrUrl, and formatFileSizeLabel enforce safe payloads", () => {
  assert.equal(isSafeAnnouncementFileUrl("https://drive.google.com/file/d/123"), true);
  assert.equal(isSafeAnnouncementFileUrl("data:application/pdf;base64,JVBERi0xLjQ="), true);
  assert.equal(isSafeAnnouncementFileUrl("data:text/html;base64,PHNjcmlwdD4="), false);
  assert.equal(isSafeAnnouncementFileUrl("javascript:alert(1)"), false);
  assert.equal(isSafeImageDataOrUrl("data:image/jpeg;base64,/9j/4AAQ"), true);
  assert.equal(isSafeImageDataOrUrl("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(formatFileSizeLabel(500), "500 B");
  assert.equal(formatFileSizeLabel(25 * 1024), "25 KB");
});
test("parseTextSegmentsWithSafeLinks detects https URLs and in-portal form links while blocking unsafe schemes", () => {
  const segments = parseTextSegmentsWithSafeLinks(
    "Submit via https://smit.edu/?form=form_123 or visit https://github.com/smit-edu/docs. Ignore javascript:alert(1) and data:text/html,hi."
  );
  const links = segments.filter((s) => s.kind === "link");
  assert.equal(links.length, 2);
  assert.equal(links[0].href, "https://smit.edu/?form=form_123");
  assert.equal(links[0].formId, "form_123");
  assert.equal(links[1].href, "https://github.com/smit-edu/docs");
  assert.equal(links[1].formId, void 0);
  assert.equal(segments.some((s) => s.kind === "link" && /javascript:|data:/i.test(s.href || "")), false);
  const relSegments = parseTextSegmentsWithSafeLinks("Open /?form=form_alpha_9 now!");
  assert.equal(relSegments[1].kind, "link");
  assert.equal(relSegments[1].formId, "form_alpha_9");
  assert.equal(extractSafeFormIdFromUrl("https://portal.smit.edu/?form=valid_id-1"), "valid_id-1");
  assert.equal(extractSafeFormIdFromUrl("https://portal.smit.edu/?form=../evil"), void 0);
});
