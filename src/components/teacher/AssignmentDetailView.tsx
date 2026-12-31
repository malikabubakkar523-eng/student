import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  Save,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  csvEscape,
  formatCountdown,
  formatDateTime,
  formatShortDate,
  getAssignedStudents,
  isAssignmentDeadlineOver,
  isSafeExternalUrl,
} from '../../utils/academicLogic';
import type {
  Assignment,
  StudentProfile,
  Submission,
  SubmissionEvalStatus,
} from '../../types/academic';
import {
  Avatar,
  btnEmeraldClass,
  btnSecondaryClass,
  EmptyState,
  ImageLightbox,
  inputClass,
  labelClass,
  SlideDrawer,
  StatusBadge,
} from '../ui/Primitives';

export function AssignmentDetailView({
  assignment,
  onBack,
  onOpenShareForm,
  backLabel = 'Assignments',
}: {
  assignment: Assignment;
  onBack: () => void;
  onOpenShareForm?: (formId: string) => void;
  backLabel?: string;
}) {
  const {
    account,
    students,
    submissions,
    formResponses,
    forms,
    updateAssignmentSchedule,
    toggleSubmissionCheck,
    evaluateSubmission,
    deleteAssignment,
    pushToast,
  } = useCampus();

  const toLocalDateTimeInput = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const [startInput, setStartInput] = useState(() => toLocalDateTimeInput(assignment.startAt));
  const [deadlineInput, setDeadlineInput] = useState(() =>
    toLocalDateTimeInput(assignment.deadlineAt)
  );
  const [presentationInput, setPresentationInput] = useState(() =>
    assignment.presentationAt ? assignment.presentationAt.slice(0, 10) : ''
  );
  const [savingSchedule, setSavingSchedule] = useState(false);

  const [activeTab, setActiveTab] = useState<'submitted' | 'unsubmitted' | 'checked'>('submitted');
  const [search, setSearch] = useState('');
  const [previewStudent, setPreviewStudent] = useState<{
    src?: string;
    name: string;
    subtitle?: string;
  } | null>(null);

  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [evalMarks, setEvalMarks] = useState<number>(85);
  const [evalFeedback, setEvalFeedback] = useState('');
  const [evalSaving, setEvalSaving] = useState(false);

  const deadlineClosed = isAssignmentDeadlineOver(assignment);
  const linkedForm = assignment.sourceFormId
    ? forms.find((f) => f.id === assignment.sourceFormId)
    : undefined;

  // Strictly scoped target cohort for this assignment's class/batch
  const targetStudents = useMemo(
    () => getAssignedStudents(assignment, students),
    [assignment, students]
  );

  const assignmentSubmissions = useMemo(
    () =>
      submissions
        .filter((sub) => sub.assignmentId === assignment.id)
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
    [submissions, assignment.id]
  );

  const submittedStudentIds = useMemo(
    () => new Set(assignmentSubmissions.map((s) => s.studentId)),
    [assignmentSubmissions]
  );

  const unsubmittedStudents = useMemo(
    () => targetStudents.filter((s) => !submittedStudentIds.has(s.id)),
    [targetStudents, submittedStudentIds]
  );

  const checkedSubmissions = useMemo(
    () => assignmentSubmissions.filter((sub) => Boolean(sub.checked)),
    [assignmentSubmissions]
  );

  const query = search.trim().toLowerCase();

  const filterSubList = (list: Submission[]) => {
    if (!query) return list;
    return list.filter((sub) => {
      const stu = students.find((s) => s.id === sub.studentId);
      const hay = `${sub.studentName} ${stu?.studentId || ''} ${stu?.email || ''} ${stu?.batchName || ''} ${sub.projectTitle} ${sub.projectDescription}`.toLowerCase();
      return hay.includes(query);
    });
  };

  const filteredSubmissions = useMemo(
    () => filterSubList(activeTab === 'checked' ? checkedSubmissions : assignmentSubmissions),
    [assignmentSubmissions, checkedSubmissions, activeTab, students, query]
  );

  const filteredUnsubmitted = useMemo(() => {
    if (!query) return unsubmittedStudents;
    return unsubmittedStudents.filter((stu) =>
      `${stu.fullName} ${stu.studentId} ${stu.email} ${stu.batchName} ${stu.whatsapp}`
        .toLowerCase()
        .includes(query)
    );
  }, [unsubmittedStudents, query]);

  const getProposalForStudent = (stu: StudentProfile) => {
    if (!assignment.sourceFormId) return undefined;
    return formResponses.find(
      (r) =>
        r.formId === assignment.sourceFormId &&
        ((r.studentId && r.studentId.toLowerCase() === stu.studentId.toLowerCase()) ||
          r.respondentEmail.toLowerCase() === stu.email.toLowerCase() ||
          (stu.uid && r.respondentUid === stu.uid))
    );
  };

  const extractProposalTitle = (stu: StudentProfile) => {
    const resp = getProposalForStudent(stu);
    if (!resp || !linkedForm) return undefined;
    const projectQ = linkedForm.questions.find(
      (q) =>
        q.type !== 'section' &&
        /project|title|idea|topic|assignment|name/i.test(q.label) &&
        !/your name|full name|student name|roll/i.test(q.label)
    );
    const val = projectQ ? resp.answers[projectQ.id] : undefined;
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startInput || !deadlineInput) {
      pushToast('Both start and last date/time are required.', 'error');
      return;
    }
    const startMs = new Date(startInput).getTime();
    const deadMs = new Date(deadlineInput).getTime();
    if (deadMs <= startMs) {
      pushToast('Last date & time must be after start date & time.', 'error');
      return;
    }
    setSavingSchedule(true);
    try {
      await updateAssignmentSchedule(assignment.id, {
        startAt: new Date(startInput).toISOString(),
        deadlineAt: new Date(deadlineInput).toISOString(),
        presentationAt: presentationInput
          ? new Date(`${presentationInput}T14:00:00.000Z`).toISOString()
          : undefined,
      });
    } finally {
      setSavingSchedule(false);
    }
  };

  const copyFormLink = async () => {
    if (!assignment.sourceFormId) return;
    const url = `${window.location.origin}/?form=${encodeURIComponent(assignment.sourceFormId)}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast('Public form URL copied to clipboard.');
    } catch {
      pushToast(url, 'info');
    }
  };

  const openEvalDrawer = (sub: Submission) => {
    setSelectedSub(sub);
    setEvalMarks(sub.marks ?? 85);
    setEvalFeedback(sub.feedback || '');
  };

  const handleEvaluate = async (nextStatus: SubmissionEvalStatus) => {
    if (!selectedSub) return;
    setEvalSaving(true);
    try {
      const max = assignment.maxMarks || 100;
      await evaluateSubmission(selectedSub.id, {
        evaluationStatus: nextStatus,
        marks: Math.min(max, Math.max(0, Number(evalMarks) || 0)),
        feedback: evalFeedback.trim(),
        evaluatedBy: account?.displayName || 'Sir Tatheer',
      });
      setSelectedSub(null);
    } finally {
      setEvalSaving(false);
    }
  };

  const handleExportCsv = () => {
    const slug = assignment.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40);
    let csv = '';
    if (activeTab === 'submitted' || activeTab === 'checked') {
      const headers = [
        '#',
        'Student Name',
        'Roll ID',
        'Email',
        'Class / Batch',
        'Project Title',
        'GitHub URL',
        'Live URL',
        'Submitted At',
        'Score',
        'Status',
        'Checked',
      ];
      const rows = filteredSubmissions.map((sub, i) => {
        const stu = students.find((s) => s.id === sub.studentId);
        return [
          String(i + 1),
          sub.studentName,
          stu?.studentId || '',
          stu?.email || '',
          stu?.batchName || assignment.batchName,
          sub.projectTitle,
          sub.githubUrl || '',
          sub.liveUrl || '',
          formatDateTime(sub.submittedAt),
          typeof sub.marks === 'number' ? `${sub.marks}/${assignment.maxMarks || 100}` : '',
          sub.isLate ? 'Late' : sub.evaluationStatus,
          sub.checked ? 'Yes' : 'No',
        ]
          .map(csvEscape)
          .join(',');
      });
      csv = [headers.map(csvEscape).join(','), ...rows].join('\n');
    } else {
      const headers = ['#', 'Student Name', 'Roll ID', 'Class / Batch', 'WhatsApp', 'Email', 'Status'];
      const rows = filteredUnsubmitted.map((stu, i) =>
        [
          String(i + 1),
          stu.fullName,
          stu.studentId,
          stu.batchName,
          stu.whatsapp,
          stu.email,
          deadlineClosed ? 'Missing' : 'Pending',
        ]
          .map(csvEscape)
          .join(',')
      );
      csv = [headers.map(csvEscape).join(','), ...rows].join('\n');
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'assignment'}_${activeTab}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${activeTab} student table to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onBack} className={btnSecondaryClass}>
            <ArrowLeft className="w-4 h-4" />
            {backLabel}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] font-semibold">
                {assignment.assignmentMode === 'form_proposal'
                  ? 'Assignment by Form'
                  : 'Manual Assignment'}
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#C7D7EE] text-[#0F274A] font-semibold">
                {assignment.batchName}
              </span>
              <StatusBadge
                status={deadlineClosed ? 'overdue' : 'active'}
                labelOverride={deadlineClosed ? 'Submissions Closed' : 'Open for Submissions'}
              />
            </div>
            <h2 className="mt-1 font-display text-base sm:text-lg font-bold text-[#0F274A] truncate">
              {assignment.title}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {assignment.sourceFormId && (
            <>
              <button type="button" onClick={() => void copyFormLink()} className={btnSecondaryClass}>
                <Copy className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Copy Form URL
              </button>
              {onOpenShareForm && (
                <button
                  type="button"
                  onClick={() => onOpenShareForm(assignment.sourceFormId!)}
                  className={btnSecondaryClass}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Form
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={async () => {
              const deleted = await deleteAssignment(assignment.id);
              if (deleted) onBack();
            }}
            aria-label={`Delete ${assignment.title}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Brief + Editable Deadline Schedule Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white border border-[#DCE7F7] rounded-xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#1D4ED8]">
              Brief &amp; Class Scope
            </span>
            <span className="text-xs font-semibold text-[#0F274A]">{assignment.batchName}</span>
          </div>
          {assignment.projectName && (
            <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
              <div className="text-[10.5px] font-mono uppercase text-[#1D4ED8]">
                Base Project Topic
              </div>
              <div className="text-sm font-bold text-[#0F274A] mt-0.5">
                {assignment.projectName}
              </div>
            </div>
          )}
          <p className="text-xs text-[#476285] leading-relaxed">
            {assignment.summary ||
              assignment.instructions ||
              'Students submit their GitHub repository and live website URL here.'}
          </p>
          <div className="pt-2 border-t border-[#E5EEFA] grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[#526F99] block">Cohort Size</span>
              <span className="font-mono font-bold text-[#0F274A]">
                {targetStudents.length} students
              </span>
            </div>
            <div className="text-right">
              <span className="text-[#526F99] block">Deadline Status</span>
              <span className="font-mono font-semibold text-[#1D4ED8]">
                {formatCountdown(assignment.deadlineAt)}
              </span>
            </div>
          </div>
        </div>

        {/* Inline Schedule & Deadline Control */}
        <form
          onSubmit={handleSaveSchedule}
          className="lg:col-span-8 bg-white border border-[#DCE7F7] rounded-xl p-5 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#1D4ED8]">
                Schedule Control · Adjust Anytime
              </span>
              <h3 className="font-display text-sm font-bold text-[#0F274A]">
                Increase or Decrease Assignment Deadline
              </h3>
            </div>
            <button type="submit" disabled={savingSchedule} className={btnEmeraldClass}>
              <Save className="w-3.5 h-3.5" />
              {savingSchedule ? 'Updating…' : 'Update Dates & Time'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="det-start" className={labelClass}>
                Start Date &amp; Time
              </label>
              <input
                id="det-start"
                type="datetime-local"
                value={startInput}
                onChange={(e) => setStartInput(e.target.value)}
                className={`${inputClass} px-2.5 text-xs`}
              />
            </div>
            <div>
              <label htmlFor="det-deadline" className={labelClass}>
                Last Date &amp; Time
              </label>
              <input
                id="det-deadline"
                type="datetime-local"
                value={deadlineInput}
                onChange={(e) => setDeadlineInput(e.target.value)}
                className={`${inputClass} px-2.5 text-xs`}
              />
            </div>
            <div>
              <label htmlFor="det-pres" className={labelClass}>
                Presentation Date
              </label>
              <input
                id="det-pres"
                type="date"
                value={presentationInput}
                onChange={(e) => setPresentationInput(e.target.value)}
                className={`${inputClass} px-2.5 text-xs`}
              />
            </div>
          </div>
          <p className="text-[11px] text-[#526F99]">
            Once Last Date &amp; Time passes, submissions automatically lock in the Student Portal.
            Extend the date here anytime to re-open.
          </p>
        </form>
      </div>

      {/* Table Controls Bar: Submitted / Unsubmitted / Checked Tabs + Search + Export CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#DCE7F7] rounded-xl px-4 py-3 shadow-xs">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7]">
          <button
            type="button"
            onClick={() => setActiveTab('submitted')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'submitted'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-[#476285] hover:text-[#0F274A]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Submitted Students ({assignmentSubmissions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('unsubmitted')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'unsubmitted'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-[#476285] hover:text-[#0F274A]'
            }`}
          >
            <UserX className="w-3.5 h-3.5" />
            Unsubmitted Students ({unsubmittedStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('checked')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'checked'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-[#476285] hover:text-[#0F274A]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Checked ({checkedSubmissions.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, roll ID, or project…"
              className={`${inputClass} pl-8 py-1.5 text-xs`}
            />
          </div>
          <button type="button" onClick={handleExportCsv} className={btnSecondaryClass}>
            <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Table View: Submitted / Checked vs Unsubmitted */}
      {activeTab === 'submitted' || activeTab === 'checked' ? (
        filteredSubmissions.length === 0 ? (
          <EmptyState
            icon={activeTab === 'checked' ? CheckCircle2 : UserCheck}
            title={
              activeTab === 'checked'
                ? 'No checked submissions yet'
                : 'No submitted records found'
            }
            description={
              query
                ? 'No student submissions match your current search filter.'
                : activeTab === 'checked'
                ? 'Mark student submissions as Checked from the Submitted Students tab to list them here.'
                : 'No students from this class have submitted this assignment yet.'
            }
          />
        ) : (
          <>
            <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                      <th className="py-3 px-2.5 font-semibold w-9 text-center">#</th>
                      <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Student</th>
                      <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Class</th>
                      <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Project</th>
                      <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Links</th>
                      <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Marks</th>
                      <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Status</th>
                      <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap">
                        Check / Review
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EEFA] text-xs">
                    {filteredSubmissions.map((sub, idx) => {
                      const stu = students.find((s) => s.id === sub.studentId);
                      const isChecked = Boolean(sub.checked);
                      return (
                        <tr
                          key={sub.id}
                          className={`transition-colors ${
                            isChecked ? 'bg-[#EFF6FF]/75' : 'hover:bg-[#F5F9FF]'
                          }`}
                        >
                          <td className="py-3 px-2.5 text-center font-mono font-bold text-[#526F99]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-2.5 max-w-[195px]">
                            <div className="flex items-center gap-2">
                              <Avatar
                                src={stu?.avatarUrl}
                                name={sub.studentName}
                                size="sm"
                                onClick={() =>
                                  setPreviewStudent({
                                    src: stu?.avatarUrl,
                                    name: sub.studentName,
                                    subtitle: stu?.studentId,
                                  })
                                }
                              />
                              <div className="min-w-0">
                                <div
                                  className={`font-semibold truncate ${
                                    isChecked
                                      ? 'line-through decoration-2 decoration-[#1D4ED8] text-[#476285]'
                                      : 'text-[#0F274A]'
                                  }`}
                                >
                                  {sub.studentName}
                                </div>
                                <div className="font-mono text-[10.5px] text-[#526F99] truncate">
                                  {stu?.studentId || '—'}
                                  {stu?.email ? ` · ${stu.email}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                              {stu?.batchName || assignment.batchName}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 max-w-[170px]">
                            <div className="font-semibold text-[#0F274A] truncate">
                              {sub.projectTitle}{' '}
                              <span className="font-mono text-[10px] text-[#526F99]">
                                v{sub.version}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#526F99] truncate mt-0.5">
                              {formatShortDate(sub.submittedAt)} · {sub.projectDescription}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {isSafeExternalUrl(sub.githubUrl) ? (
                                <a
                                  href={sub.githubUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#0F274A] hover:text-[#1D4ED8] font-semibold"
                                >
                                  <GitBranch className="w-3.5 h-3.5 text-[#1D4ED8]" />
                                  GitHub
                                </a>
                              ) : (
                                <span className="text-[#7D95B5]">—</span>
                              )}
                              {isSafeExternalUrl(sub.liveUrl) && (
                                <a
                                  href={sub.liveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold"
                                >
                                  <Globe className="w-3.5 h-3.5" />
                                  Live
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#0F274A] tabular-nums whitespace-nowrap">
                            {typeof sub.marks === 'number'
                              ? `${sub.marks}/${assignment.maxMarks || 100}`
                              : '—'}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              status={sub.isLate ? 'late' : sub.evaluationStatus}
                              labelOverride={sub.isLate ? 'Late' : undefined}
                            />
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void toggleSubmissionCheck(sub.id, !isChecked)}
                                aria-label={
                                  isChecked
                                    ? `Uncheck ${sub.studentName}`
                                    : `Check ${sub.studentName}`
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                                  isChecked
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-[#0F274A] border-[#C7D7EE] hover:border-[#1D4ED8]'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{isChecked ? 'Checked' : 'Check'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEvalDrawer(sub)}
                                className="px-3 py-1.5 text-xs font-semibold text-[#0F274A] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
                              >
                                Review
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card Fallback */}
            <div className="md:hidden space-y-3">
              {filteredSubmissions.map((sub, idx) => {
                const stu = students.find((s) => s.id === sub.studentId);
                const isChecked = Boolean(sub.checked);
                return (
                  <div
                    key={sub.id}
                    className={`bg-white border rounded-xl p-4 space-y-2.5 shadow-xs ${
                      isChecked ? 'border-[#93C5FD] bg-[#EFF6FF]/60' : 'border-[#DCE7F7]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#526F99]">
                          #{idx + 1}
                        </span>
                        <Avatar src={stu?.avatarUrl} name={sub.studentName} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#0F274A] truncate">
                            {sub.studentName}
                          </div>
                          <div className="font-mono text-[11px] text-[#526F99]">
                            {stu?.studentId || '—'} · {stu?.batchName || assignment.batchName}
                          </div>
                        </div>
                      </div>
                      <StatusBadge
                        status={sub.isLate ? 'late' : sub.evaluationStatus}
                        labelOverride={sub.isLate ? 'Late' : undefined}
                      />
                    </div>
                    <div className="text-xs font-semibold text-[#0F274A]">{sub.projectTitle}</div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5EEFA]">
                      <div className="flex items-center gap-3 text-xs">
                        {isSafeExternalUrl(sub.githubUrl) && (
                          <a
                            href={sub.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0F274A]"
                          >
                            <GitBranch className="w-3.5 h-3.5 text-[#1D4ED8]" /> GitHub
                          </a>
                        )}
                        {isSafeExternalUrl(sub.liveUrl) && (
                          <a
                            href={sub.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8]"
                          >
                            <Globe className="w-3.5 h-3.5" /> Live
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void toggleSubmissionCheck(sub.id, !isChecked)}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-lg border ${
                            isChecked
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white text-[#0F274A] border-[#C7D7EE]'
                          }`}
                        >
                          {isChecked ? 'Checked' : 'Check'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvalDrawer(sub)}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#EFF6FF] text-[#0F274A] rounded-lg"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )
      ) : filteredUnsubmitted.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={
            query
              ? 'No matching unsubmitted students'
              : 'Every student in this class has submitted!'
          }
          description={
            query
              ? 'Try clearing the search box to view all unsubmitted students.'
              : `100% of assigned students in ${assignment.batchName} turned in this assignment.`
          }
        />
      ) : (
        <>
          <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                    <th className="py-3 px-4 font-semibold w-12 text-center">#</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Student</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Roll ID</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Class / Batch</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">WhatsApp</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Email</th>
                    {assignment.sourceFormId && (
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Form Proposal</th>
                    )}
                    <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EEFA] text-xs">
                  {filteredUnsubmitted.map((stu, idx) => {
                    const chosenProposal = extractProposalTitle(stu);
                    return (
                      <tr key={stu.id} className="hover:bg-[#F5F9FF] transition-colors">
                        <td className="py-3 px-4 text-center font-mono font-bold text-[#526F99]">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={stu.avatarUrl}
                              name={stu.fullName}
                              size="sm"
                              onClick={() =>
                                setPreviewStudent({
                                  src: stu.avatarUrl,
                                  name: stu.fullName,
                                  subtitle: `${stu.studentId} · ${stu.batchName}`,
                                })
                              }
                            />
                            <span className="font-semibold text-[#0F274A]">{stu.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#0F274A] whitespace-nowrap">
                          {stu.studentId}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                            {stu.batchName}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#526F99] whitespace-nowrap">
                          {stu.whatsapp}
                        </td>
                        <td className="py-3 px-4 text-[#526F99] whitespace-nowrap">
                          {stu.email}
                        </td>
                        {assignment.sourceFormId && (
                          <td className="py-3 px-4 text-[#1D4ED8] font-medium max-w-[200px] truncate">
                            {chosenProposal || '—'}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <StatusBadge
                            status={deadlineClosed ? 'overdue' : 'waiting'}
                            labelOverride={deadlineClosed ? 'Missing' : 'Pending'}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-2.5">
            {filteredUnsubmitted.map((stu, idx) => (
              <div
                key={stu.id}
                className="bg-white border border-[#DCE7F7] rounded-xl p-4 flex items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-bold text-[#526F99]">#{idx + 1}</span>
                  <Avatar src={stu.avatarUrl} name={stu.fullName} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F274A] truncate">
                      {stu.fullName}
                    </div>
                    <div className="text-[11px] font-mono text-[#526F99] truncate">
                      {stu.studentId} · {stu.batchName}
                    </div>
                  </div>
                </div>
                <StatusBadge
                  status={deadlineClosed ? 'overdue' : 'waiting'}
                  labelOverride={deadlineClosed ? 'Missing' : 'Pending'}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {/* Evaluation Drawer */}
      <SlideDrawer
        open={Boolean(selectedSub)}
        onClose={() => setSelectedSub(null)}
        title={selectedSub?.projectTitle || 'Submission Review'}
        subtitle={
          selectedSub
            ? `${selectedSub.studentName} · Submitted ${formatDateTime(selectedSub.submittedAt)}`
            : ''
        }
      >
        {selectedSub && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#526F99]">
                  Assignment
                </div>
                <div className="text-sm font-semibold text-[#0F274A] mt-0.5">
                  {assignment.title}
                </div>
              </div>
              <StatusBadge status={selectedSub.evaluationStatus} />
            </div>

            <div>
              <div className="text-xs font-semibold text-[#476285] mb-1.5">
                Project Description
              </div>
              <p className="text-sm leading-relaxed text-[#0F274A] whitespace-pre-line">
                {selectedSub.projectDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isSafeExternalUrl(selectedSub.githubUrl) && (
                <a
                  href={selectedSub.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#FFFFFF] border border-[#C7D7EE] text-xs font-semibold text-[#0F274A] hover:border-[#1D4ED8]"
                >
                  <span className="inline-flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-[#1D4ED8]" />
                    GitHub Repository
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#526F99]" />
                </a>
              )}
              {isSafeExternalUrl(selectedSub.liveUrl) && (
                <a
                  href={selectedSub.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    Live Website
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5EEFA] space-y-4">
              <div>
                <label htmlFor="det-eval-marks" className={labelClass}>
                  Marks (out of {assignment.maxMarks || 100})
                </label>
                <input
                  id="det-eval-marks"
                  type="number"
                  min={0}
                  max={assignment.maxMarks || 100}
                  value={evalMarks}
                  onChange={(e) => setEvalMarks(Number(e.target.value))}
                  className={`${inputClass} w-32 font-mono tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="det-eval-fb" className={labelClass}>
                  Instructor Feedback
                </label>
                <textarea
                  id="det-eval-fb"
                  rows={4}
                  value={evalFeedback}
                  onChange={(e) => setEvalFeedback(e.target.value)}
                  placeholder="Write constructive feedback for the student…"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={evalSaving}
                  onClick={() => void handleEvaluate('approved')}
                  className={btnEmeraldClass}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; Save Marks
                </button>
                <button
                  type="button"
                  disabled={evalSaving}
                  onClick={() => void handleEvaluate('reviewed')}
                  className={btnSecondaryClass}
                >
                  Save as Reviewed
                </button>
                <button
                  type="button"
                  disabled={evalSaving}
                  onClick={() => void handleEvaluate('revision_requested')}
                  className="px-4 py-2 text-sm font-semibold text-[#B45309] bg-[#FEF3C7] hover:bg-[#FDE68A] rounded-lg transition-colors cursor-pointer"
                >
                  Request Revision
                </button>
              </div>
            </div>
          </div>
        )}
      </SlideDrawer>

      <ImageLightbox
        open={Boolean(previewStudent)}
        src={previewStudent?.src}
        title={previewStudent?.name || ''}
        subtitle={previewStudent?.subtitle}
        onClose={() => setPreviewStudent(null)}
      />
    </div>
  );
}
