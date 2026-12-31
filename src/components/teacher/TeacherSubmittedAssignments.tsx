import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  GitBranch,
  Globe,
  History,
  MoreVertical,
  Search,
  UserX,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  formatDateTime,
  formatShortDate,
  getAssignedStudents,
  isAssignmentDeadlineOver,
  isSafeExternalUrl,
  matchesClassScope,
  sortAssignmentsNewestFirst,
  splitCurrentAndHistoryAssignments,
} from '../../utils/academicLogic';
import type { Assignment, Submission, SubmissionEvalStatus } from '../../types/academic';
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
import { AssignmentDetailView } from './AssignmentDetailView';

export function TeacherSubmittedAssignments({
  globalSearch,
  onOpenShareForm,
}: {
  globalSearch: string;
  onOpenShareForm?: (formId: string) => void;
}) {
  const {
    assignments,
    submissions,
    students,
    batches,
    account,
    activeClass,
    evaluateSubmission,
    toggleSubmissionCheck,
  } = useCampus();

  const [viewMode, setViewMode] = useState<'main' | 'history' | 'detail'>('main');
  const [detailReturnMode, setDetailReturnMode] = useState<'main' | 'history'>('history');
  const [openedAssignmentId, setOpenedAssignmentId] = useState<string | null>(null);

  const [mainTab, setMainTab] = useState<'submitted' | 'unsubmitted' | 'checked'>('submitted');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>(activeClass?.name || 'all');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('all');
  const [search, setSearch] = useState('');

  // History page filters
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'previous' | 'all' | 'open' | 'archived'>('previous');
  const [historySearch, setHistorySearch] = useState('');

  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const [selectedSub, setSelectedSub] = useState<{
    submission: Submission;
    assignment?: Assignment;
  } | null>(null);

  const [previewPhoto, setPreviewPhoto] = useState<{
    src?: string;
    name: string;
    subtitle?: string;
  } | null>(null);

  const [evalMarks, setEvalMarks] = useState<number>(0);
  const [evalFeedback, setEvalFeedback] = useState('');
  const [evalSaving, setEvalSaving] = useState(false);

  useEffect(() => {
    setSelectedClassFilter(activeClass?.name || 'all');
  }, [activeClass?.id, activeClass?.name]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const availableClassOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of batches) {
      if (b.name?.trim()) map.set(b.name.trim().toLowerCase(), b.name.trim());
    }
    for (const a of assignments) {
      if (a.batchName?.trim() && a.batchId !== 'all') {
        map.set(a.batchName.trim().toLowerCase(), a.batchName.trim());
      }
    }
    for (const s of students) {
      if (s.batchName?.trim() && s.batchId !== 'all') {
        map.set(s.batchName.trim().toLowerCase(), s.batchName.trim());
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [batches, assignments, students]);

  const classTarget = useMemo(() => {
    if (selectedClassFilter === 'all') return null;
    const matchedBatch = batches.find(
      (b) =>
        b.id === selectedClassFilter ||
        b.name.trim().toLowerCase() === selectedClassFilter.trim().toLowerCase()
    );
    return {
      id: matchedBatch?.id || selectedClassFilter,
      name: matchedBatch?.name || selectedClassFilter,
    };
  }, [batches, selectedClassFilter]);

  const { current: currentAssignments, history: previousAssignments } = useMemo(() => {
    const scoped = assignments.filter(
      (a) => !classTarget || matchesClassScope(a, classTarget, { includeGlobal: false })
    );
    return splitCurrentAndHistoryAssignments(scoped);
  }, [assignments, classTarget]);

  // Main page displays ONLY current-week / active assignments
  const sortedAssignments = currentAssignments;

  // Reset selectedAssignmentId if the selected assignment no longer belongs to the chosen class
  useEffect(() => {
    if (
      selectedAssignmentId !== 'all' &&
      !sortedAssignments.some((a) => a.id === selectedAssignmentId)
    ) {
      setSelectedAssignmentId('all');
    }
  }, [selectedAssignmentId, sortedAssignments]);

  const scopedAssignmentIds = useMemo(
    () => new Set(sortedAssignments.map((a) => a.id)),
    [sortedAssignments]
  );

  const scopedStudents = useMemo(
    () =>
      !classTarget
        ? students
        : students.filter((s) => matchesClassScope(s, classTarget, { includeGlobal: false })),
    [students, classTarget]
  );

  const scopedStudentIds = useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents]
  );

  const scopedSubmissions = useMemo(
    () =>
      submissions.filter((sub) => {
        if (!scopedAssignmentIds.has(sub.assignmentId)) return false;
        if (!classTarget) return true;
        const stuExists = students.some((s) => s.id === sub.studentId);
        return !stuExists || scopedStudentIds.has(sub.studentId);
      }),
    [submissions, classTarget, scopedAssignmentIds, scopedStudentIds, students]
  );

  const rows = useMemo(() => {
    return [...scopedSubmissions]
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .filter((sub) => {
        if (mainTab === 'submitted' && sub.checked) return false;
        if (mainTab === 'checked' && !sub.checked) return false;
        if (selectedAssignmentId !== 'all' && sub.assignmentId !== selectedAssignmentId) {
          return false;
        }
        if (effectiveSearch) {
          const asgn = assignments.find((a) => a.id === sub.assignmentId);
          const stu = students.find((s) => s.id === sub.studentId);
          const hay = `${sub.projectTitle} ${sub.studentName} ${stu?.studentId || ''} ${stu?.batchName || ''} ${sub.projectDescription} ${asgn?.title || ''}`.toLowerCase();
          if (!hay.includes(effectiveSearch)) return false;
        }
        return true;
      })
      .map((sub) => ({
        submission: sub,
        assignment: assignments.find((a) => a.id === sub.assignmentId),
        student: students.find((s) => s.id === sub.studentId),
      }));
  }, [scopedSubmissions, mainTab, selectedAssignmentId, effectiveSearch, assignments, students]);

  // Target assignment for unsubmitted tab (strictly scoped to chosen assignment + class)
  const unsubmittedTargetAssignment = useMemo(() => {
    if (selectedAssignmentId !== 'all') {
      return sortedAssignments.find((a) => a.id === selectedAssignmentId);
    }
    return sortedAssignments[0];
  }, [selectedAssignmentId, sortedAssignments]);

  const unsubmittedStudents = useMemo(() => {
    if (!unsubmittedTargetAssignment) return [];
    const scope = getAssignedStudents(unsubmittedTargetAssignment, scopedStudents);
    const turnedInIds = new Set(
      submissions
        .filter((sub) => sub.assignmentId === unsubmittedTargetAssignment.id)
        .map((sub) => sub.studentId)
    );
    return scope.filter((stu) => {
      if (turnedInIds.has(stu.id)) return false;
      if (effectiveSearch) {
        return `${stu.fullName} ${stu.studentId} ${stu.email} ${stu.batchName}`
          .toLowerCase()
          .includes(effectiveSearch);
      }
      return true;
    });
  }, [unsubmittedTargetAssignment, scopedStudents, submissions, effectiveSearch]);

  const counts = useMemo(
    () => ({
      submitted: scopedSubmissions.filter(
        (s) => !s.checked && (selectedAssignmentId === 'all' || s.assignmentId === selectedAssignmentId)
      ).length,
      checked: scopedSubmissions.filter(
        (s) => s.checked && (selectedAssignmentId === 'all' || s.assignmentId === selectedAssignmentId)
      ).length,
    }),
    [scopedSubmissions, selectedAssignmentId]
  );

  const allClassAssignments = useMemo(
    () =>
      sortAssignmentsNewestFirst(
        assignments.filter(
          (a) =>
            a.status !== 'draft' &&
            (!classTarget || matchesClassScope(a, classTarget, { includeGlobal: false }))
        )
      ),
    [assignments, classTarget]
  );

  const historyTabCounts = useMemo(
    () => ({
      previous: previousAssignments.length,
      all: allClassAssignments.length,
      open: currentAssignments.length,
      archived: allClassAssignments.filter((a) => a.status === 'archived').length,
    }),
    [previousAssignments.length, allClassAssignments, currentAssignments.length]
  );

  // Full Assignment History list (Previous/Closed + Active + Archived)
  const historyRows = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const base =
      historyStatusFilter === 'previous'
        ? previousAssignments
        : historyStatusFilter === 'open'
        ? currentAssignments
        : historyStatusFilter === 'archived'
        ? allClassAssignments.filter((a) => a.status === 'archived')
        : allClassAssignments;
    if (!q) return base;
    return base.filter((a) =>
      `${a.title} ${a.projectName || ''} ${a.batchName} ${a.course}`.toLowerCase().includes(q)
    );
  }, [historyStatusFilter, previousAssignments, currentAssignments, allClassAssignments, historySearch]);

  const historySummary = useMemo(() => {
    let totalSubmitted = 0;
    let totalUnsubmitted = 0;
    let totalChecked = 0;
    for (const a of historyRows) {
      const cohort = getAssignedStudents(a, students);
      const cohortSet = new Set(cohort.map((s) => s.id));
      const asgnSubs = submissions.filter(
        (s) => s.assignmentId === a.id && cohortSet.has(s.studentId)
      );
      totalSubmitted += asgnSubs.length;
      totalChecked += asgnSubs.filter((s) => Boolean(s.checked)).length;
      totalUnsubmitted += Math.max(0, cohort.length - asgnSubs.length);
    }
    return {
      totalAssignments: historyRows.length,
      totalSubmitted,
      totalUnsubmitted,
      totalChecked,
    };
  }, [historyRows, students, submissions]);

  const openedAssignment = useMemo(
    () => (openedAssignmentId ? assignments.find((a) => a.id === openedAssignmentId) : undefined),
    [assignments, openedAssignmentId]
  );

  const openAssignmentDetail = (assignmentId: string, returnTo: 'main' | 'history') => {
    setOpenedAssignmentId(assignmentId);
    setDetailReturnMode(returnTo);
    setViewMode('detail');
  };

  const openDrawer = (submission: Submission, assignment?: Assignment) => {
    setSelectedSub({ submission, assignment });
    setEvalMarks(submission.marks ?? 85);
    setEvalFeedback(submission.feedback || '');
  };

  const handleEvaluate = async (nextStatus: SubmissionEvalStatus) => {
    if (!selectedSub) return;
    setEvalSaving(true);
    try {
      const max = selectedSub.assignment?.maxMarks || 100;
      await evaluateSubmission(selectedSub.submission.id, {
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

  // Full-size opened assignment detail page (Submitted & Unsubmitted tables)
  if (viewMode === 'detail' && openedAssignment) {
    return (
      <AssignmentDetailView
        assignment={openedAssignment}
        onBack={() => setViewMode(detailReturnMode)}
        backLabel={
          detailReturnMode === 'history' ? 'Assignment History' : 'Submitted Assignments'
        }
        onOpenShareForm={onOpenShareForm}
      />
    );
  }

  // Full-size Assignment History & Archives Page
  if (viewMode === 'history') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[#DCE7F7]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setViewMode('main')}
              className={btnSecondaryClass}
            >
              <ArrowLeft className="w-4 h-4" />
              Current Week
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
                  Assignment History &amp; Archives
                </h2>
                {selectedClassFilter !== 'all' && (
                  <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                    {selectedClassFilter}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="bg-white border border-[#DCE7F7] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5EEFA] shadow-xs">
          <div className="px-5 py-3.5">
            <div className="text-[11px] font-semibold text-[#526F99]">Assignments Listed</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F274A] tabular-nums">
              {historySummary.totalAssignments}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-[11px] font-semibold text-[#526F99]">Total Submitted</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#1D4ED8] tabular-nums">
              {historySummary.totalSubmitted}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-[11px] font-semibold text-[#526F99]">Pending / Unsubmitted</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#B45309] tabular-nums">
              {historySummary.totalUnsubmitted}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-[11px] font-semibold text-[#526F99]">Checked Verified</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F274A] tabular-nums">
              {historySummary.totalChecked}
            </div>
          </div>
        </div>

        {/* History Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#DCE7F7] rounded-xl px-4 py-3 shadow-xs">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7]">
            {([
              { id: 'previous', label: `Previous & Closed (${historyTabCounts.previous})` },
              { id: 'all', label: `All (${historyTabCounts.all})` },
              { id: 'open', label: `Active Week (${historyTabCounts.open})` },
              { id: 'archived', label: `Archived (${historyTabCounts.archived})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  historyStatusFilter === tab.id
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-[#476285] hover:text-[#0F274A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <select
              aria-label="Filter history by class"
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="w-auto min-w-[140px] max-w-[190px] px-3 py-1.5 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-colors shrink-0"
            >
              <option value="all">All Classes</option>
              {availableClassOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search assignment history…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
          </div>
        </div>

        {/* Full-Width History Table */}
        {historyRows.length === 0 ? (
          <EmptyState
            icon={History}
            title="No assignments found in history"
            description="Adjust the status tab, class filter, or search query to browse previous and active assignments."
          />
        ) : (
          <>
            <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                      <th className="py-3 px-3 font-semibold w-10 text-center">#</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Assignment</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Class</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Issued</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Due Date</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Submitted</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Unsubmitted</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Checked</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Status</th>
                      <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EEFA] text-xs">
                    {historyRows.map((a, idx) => {
                      const cohort = getAssignedStudents(a, students);
                      const cohortSet = new Set(cohort.map((s) => s.id));
                      const asgnSubs = submissions.filter(
                        (s) => s.assignmentId === a.id && cohortSet.has(s.studentId)
                      );
                      const subCount = asgnSubs.length;
                      const checkedCount = asgnSubs.filter((s) => Boolean(s.checked)).length;
                      const unsubCount = Math.max(0, cohort.length - subCount);
                      const isClosed = isAssignmentDeadlineOver(a);

                      return (
                        <tr
                          key={a.id}
                          onClick={() => openAssignmentDetail(a.id, 'history')}
                          className="hover:bg-[#F5F9FF] transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-3 text-center font-mono font-bold text-[#526F99]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3 max-w-[230px]">
                            <div className="font-display text-sm font-bold text-[#0F274A] group-hover:text-[#1D4ED8] truncate transition-colors">
                              {a.title}
                            </div>
                            {a.projectName && (
                              <div className="text-[11px] text-[#526F99] truncate mt-0.5">
                                Topic: {a.projectName}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                              {a.batchName}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-[#526F99] whitespace-nowrap">
                            {formatShortDate(a.startAt)}
                          </td>
                          <td className="py-3 px-3 font-mono text-[#0F274A] whitespace-nowrap">
                            {formatShortDate(a.deadlineAt)}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap">
                            {subCount} / {cohort.length}
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#B45309] tabular-nums whitespace-nowrap">
                            {unsubCount}
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-[#0F274A] tabular-nums whitespace-nowrap">
                            {checkedCount}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusBadge
                              status={a.status === 'archived' ? 'archived' : isClosed ? 'overdue' : 'active'}
                              labelOverride={
                                a.status === 'archived' ? 'Archived' : isClosed ? 'Closed' : 'Open'
                              }
                            />
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAssignmentDetail(a.id, 'history');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <span>Open Tables</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile History Cards */}
            <div className="md:hidden space-y-3">
              {historyRows.map((a) => {
                const cohort = getAssignedStudents(a, students);
                const cohortSet = new Set(cohort.map((s) => s.id));
                const asgnSubs = submissions.filter(
                  (s) => s.assignmentId === a.id && cohortSet.has(s.studentId)
                );
                const subCount = asgnSubs.length;
                const checkedCount = asgnSubs.filter((s) => Boolean(s.checked)).length;
                const unsubCount = Math.max(0, cohort.length - subCount);
                const isClosed = isAssignmentDeadlineOver(a);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => openAssignmentDetail(a.id, 'history')}
                    className="w-full text-left bg-white border border-[#DCE7F7] hover:border-[#1D4ED8] rounded-xl p-4 space-y-2 shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                        {a.batchName}
                      </span>
                      <StatusBadge
                        status={a.status === 'archived' ? 'archived' : isClosed ? 'overdue' : 'active'}
                        labelOverride={a.status === 'archived' ? 'Archived' : isClosed ? 'Closed' : 'Open'}
                      />
                    </div>
                    <div className="font-display text-sm font-bold text-[#0F274A]">{a.title}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#526F99] pt-1 border-t border-[#E5EEFA]">
                      <span>Submitted: {subCount}/{cohort.length}</span>
                      <span>Pending: {unsubCount}</span>
                      <span>Checked: {checkedCount}</span>
                      <span>Due {formatShortDate(a.deadlineAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Clean Classic Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E5EEFA]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
              Submitted Assignments
            </h2>
            <span className="px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#C7D7EE] font-mono text-[10.5px] font-semibold text-[#0F274A]">
              Current Week Active ({currentAssignments.length})
            </span>
            {selectedClassFilter !== 'all' && (
              <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                {selectedClassFilter}
              </span>
            )}
          </div>
        </div>

        {/* Class Filter + Assignment Filter + Full-Page History Trigger */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Filter submissions by class"
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="w-auto min-w-[140px] max-w-[190px] px-3 py-2 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-colors shrink-0"
          >
            <option value="all">All Classes</option>
            {availableClassOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Filter submissions by assignment"
              value={selectedAssignmentId}
              onChange={(e) => setSelectedAssignmentId(e.target.value)}
              className="w-auto max-w-[240px] pl-8 pr-3 py-2 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-colors shrink-0"
            >
              <option value="all">All Active Week ({currentAssignments.length})</option>
              {sortedAssignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} · {a.batchName} ({formatShortDate(a.startAt)})
                </option>
              ))}
            </select>
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Assignment History Menu"
              title="Assignment History"
              className="p-2 rounded-xl bg-white border border-[#C7D7EE] text-[#0F274A] hover:border-[#1D4ED8] cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-[#DCE7F7] rounded-xl shadow-lg py-1.5 z-30 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setViewMode('history');
                  }}
                  className="w-full text-left px-4 py-2.5 font-semibold text-[#0F274A] hover:bg-[#EFF6FF] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <History className="w-4 h-4 text-[#1D4ED8]" />
                    <span>Assignment History</span>
                  </span>
                  <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8]">
                    {previousAssignments.length}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3 Action Buttons / Tabs Bar: Submitted, Unsubmitted, Checked */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#DCE7F7]">
          <button
            type="button"
            onClick={() => setMainTab('submitted')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mainTab === 'submitted' ? 'bg-[#1D4ED8] text-white' : 'text-[#476285]'
            }`}
          >
            Submitted ({counts.submitted})
          </button>
          <button
            type="button"
            onClick={() => setMainTab('unsubmitted')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mainTab === 'unsubmitted' ? 'bg-[#1D4ED8] text-white' : 'text-[#476285]'
            }`}
          >
            Unsubmitted ({unsubmittedStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setMainTab('checked')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mainTab === 'checked' ? 'bg-[#1D4ED8] text-white' : 'text-[#476285]'
            }`}
          >
            Checked ({counts.checked})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or project…"
            className={`${inputClass} pl-9 text-xs`}
          />
        </div>
      </div>

      {/* Main Content Body */}
      {mainTab === 'unsubmitted' ? (
        !unsubmittedTargetAssignment ? (
          <EmptyState
            icon={UserX}
            title={
              selectedClassFilter !== 'all'
                ? `No current-week active assignments for ${selectedClassFilter}`
                : 'No current-week active assignments'
            }
            description={
              previousAssignments.length > 0
                ? 'Active deadlines have closed. Open Assignment History to inspect unsubmitted students for previous assignments.'
                : 'Select a class or publish a current-week assignment first to track unsubmitted students.'
            }
            actionLabel={previousAssignments.length > 0 ? 'Open Assignment History' : undefined}
            onAction={previousAssignments.length > 0 ? () => setViewMode('history') : undefined}
          />
        ) : unsubmittedStudents.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="All students submitted!"
            description={`Every assigned student in ${unsubmittedTargetAssignment.batchName} has turned in their work for "${unsubmittedTargetAssignment.title}".`}
          />
        ) : (
          <div className="space-y-3">
            {/* Target Assignment Banner */}
            <div className="bg-white border border-[#DCE7F7] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#0F274A]">
                  Unsubmitted Students for:
                </span>
                <button
                  type="button"
                  onClick={() => openAssignmentDetail(unsubmittedTargetAssignment.id, 'main')}
                  className="font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  {unsubmittedTargetAssignment.title}
                </button>
                <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                  {unsubmittedTargetAssignment.batchName}
                </span>
              </div>
              <span className="font-mono text-[#526F99]">
                Due {formatShortDate(unsubmittedTargetAssignment.deadlineAt)}
              </span>
            </div>

            {/* Desktop HTML Table */}
            <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                      <th className="py-3 px-4 font-semibold w-12 text-center">#</th>
                      <th className="py-3 px-5 font-semibold whitespace-nowrap">Student</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Roll ID</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Class / Batch</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">WhatsApp</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Email</th>
                      <th className="py-3 px-5 text-right font-semibold whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EEFA] text-xs">
                    {unsubmittedStudents.map((stu, idx) => {
                      const overdue = isAssignmentDeadlineOver(unsubmittedTargetAssignment);
                      return (
                        <tr key={stu.id} className="hover:bg-[#F5F9FF] transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-center text-[#526F99]">
                            {idx + 1}
                          </td>
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                src={stu.avatarUrl}
                                name={stu.fullName}
                                size="sm"
                                onClick={() =>
                                  setPreviewPhoto({
                                    src: stu.avatarUrl,
                                    name: stu.fullName,
                                    subtitle: `${stu.studentId} · ${stu.batchName}`,
                                  })
                                }
                              />
                              <span className="font-semibold text-[#0F274A]">{stu.fullName}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#0F274A] whitespace-nowrap">
                            {stu.studentId}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                              {stu.batchName}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#526F99] whitespace-nowrap">
                            {stu.whatsapp}
                          </td>
                          <td className="py-3.5 px-4 text-[#526F99] whitespace-nowrap">
                            {stu.email}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <StatusBadge
                              status={overdue ? 'overdue' : 'waiting'}
                              labelOverride={overdue ? 'Missing' : 'Pending'}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card Fallback */}
            <div className="md:hidden space-y-2.5">
              {unsubmittedStudents.map((stu, idx) => {
                const overdue = isAssignmentDeadlineOver(unsubmittedTargetAssignment);
                return (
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
                        <div className="text-xs font-mono text-[#526F99] truncate">
                          {stu.studentId} · {stu.batchName}
                        </div>
                      </div>
                    </div>
                    <StatusBadge
                      status={overdue ? 'overdue' : 'waiting'}
                      labelOverride={overdue ? 'Missing' : 'Pending'}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={
            currentAssignments.length === 0
              ? 'No active-week submissions'
              : mainTab === 'checked'
              ? 'No checked submissions yet'
              : 'No pending submitted assignments'
          }
          description={
            currentAssignments.length === 0
              ? 'Current-week active assignments and their submissions appear here. Browse Assignment History for closed or previous weeks.'
              : mainTab === 'checked'
              ? 'Click the Check button on verified student submissions to move them here.'
              : 'Submitted work for current-week active assignments will appear here once students submit.'
          }
          actionLabel={
            currentAssignments.length === 0 && previousAssignments.length > 0
              ? 'Open Assignment History'
              : undefined
          }
          onAction={
            currentAssignments.length === 0 && previousAssignments.length > 0
              ? () => setViewMode('history')
              : undefined
          }
        />
      ) : (
        <>
          <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                    <th className="py-3 px-2 font-semibold w-8 text-center">#</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Student</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Class</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Project &amp; Description</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Assignment</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Links</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Score</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="py-3 px-2.5 text-right font-semibold whitespace-nowrap">Check / Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EEFA] text-xs">
                  {rows.map(({ submission, assignment, student }, idx) => {
                    const isChecked = Boolean(submission.checked);
                    return (
                      <tr
                        key={submission.id}
                        className={`relative transition-colors ${
                          isChecked ? 'bg-[#EFF6FF]/75' : 'hover:bg-[#F5F9FF]'
                        }`}
                      >
                        <td className="py-3 px-2 font-mono font-bold text-center text-[#526F99]">
                          {idx + 1}
                        </td>

                        <td className="py-3 px-2.5 max-w-[175px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar
                              src={student?.avatarUrl}
                              name={submission.studentName}
                              size="sm"
                              onClick={() =>
                                setPreviewPhoto({
                                  src: student?.avatarUrl,
                                  name: submission.studentName,
                                  subtitle: student?.studentId,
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
                                {submission.studentName}
                              </div>
                              <div className="font-mono text-[10.5px] text-[#526F99] truncate">
                                {student?.studentId || '—'}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                            {student?.batchName || assignment?.batchName || '—'}
                          </span>
                        </td>

                        <td className="py-3 px-2.5 max-w-[165px]">
                          <div
                            className={`font-semibold truncate ${
                              isChecked
                                ? 'line-through decoration-2 decoration-[#1D4ED8] text-[#476285]'
                                : 'text-[#0F274A]'
                            }`}
                          >
                            {submission.projectTitle}
                            <span className="ml-1 font-mono text-[10px] text-[#526F99]">
                              v{submission.version}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#526F99] line-clamp-1 mt-0.5">
                            {submission.projectDescription}
                          </p>
                        </td>

                        <td className="py-3 px-2.5 max-w-[150px] whitespace-nowrap">
                          {assignment ? (
                            <button
                              type="button"
                              onClick={() => openAssignmentDetail(assignment.id, 'main')}
                              className="text-left text-[#0F274A] hover:text-[#1D4ED8] font-medium max-w-[140px] truncate block cursor-pointer"
                            >
                              {assignment.title}
                            </button>
                          ) : (
                            <div className="text-[#0F274A] font-medium">Project Task</div>
                          )}
                          <div className="text-[10.5px] text-[#526F99]">
                            {formatShortDate(submission.submittedAt)}
                          </div>
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {isSafeExternalUrl(submission.githubUrl) ? (
                              <a
                                href={submission.githubUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0F274A] hover:text-[#1D4ED8] font-semibold"
                              >
                                <GitBranch className="w-3.5 h-3.5 text-[#1D4ED8]" /> GitHub
                              </a>
                            ) : (
                              <span className="text-[#7D95B5]">—</span>
                            )}
                            {isSafeExternalUrl(submission.liveUrl) ? (
                              <a
                                href={submission.liveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold"
                              >
                                <Globe className="w-3.5 h-3.5" /> Live
                              </a>
                            ) : null}
                          </div>
                        </td>

                        <td className="py-3 px-2.5 font-mono font-semibold text-[#0F274A] tabular-nums whitespace-nowrap">
                          {typeof submission.marks === 'number'
                            ? `${submission.marks}/${assignment?.maxMarks || 100}`
                            : '—'}
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge
                              status={submission.isLate ? 'late' : submission.evaluationStatus}
                              labelOverride={submission.isLate ? 'Late' : undefined}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void toggleSubmissionCheck(submission.id, !isChecked)}
                              aria-label={isChecked ? `Uncheck ${submission.studentName}` : `Check ${submission.studentName}`}
                              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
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
                              onClick={() => openDrawer(submission, assignment)}
                              className="px-2.5 py-1 text-xs font-semibold text-[#0F274A] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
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

          <div className="md:hidden space-y-3">
            {rows.map(({ submission, assignment, student }, idx) => {
              const isChecked = Boolean(submission.checked);
              return (
                <div
                  key={submission.id}
                  className={`bg-white border rounded-xl p-4 space-y-3 shadow-xs ${
                    isChecked ? 'border-[#93C5FD] bg-[#EFF6FF]/60' : 'border-[#DCE7F7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-bold text-[#526F99] shrink-0">#{idx + 1}</span>
                      <Avatar
                        src={student?.avatarUrl}
                        name={submission.studentName}
                        size="sm"
                        onClick={() =>
                          setPreviewPhoto({
                            src: student?.avatarUrl,
                            name: submission.studentName,
                            subtitle: student?.studentId,
                          })
                        }
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#0F274A] truncate">{submission.studentName}</div>
                        <div className="text-xs text-[#526F99] truncate">
                          {student?.batchName || assignment?.batchName || '—'} · {assignment?.title || 'Project Task'}
                        </div>
                      </div>
                    </div>
                    <StatusBadge
                      status={submission.isLate ? 'late' : submission.evaluationStatus}
                      labelOverride={submission.isLate ? 'Late' : undefined}
                    />
                  </div>

                  <div>
                    <div className="font-semibold text-xs text-[#0F274A]">
                      {submission.projectTitle} <span className="font-mono text-[#526F99]">v{submission.version}</span>
                    </div>
                    <p className="text-xs text-[#526F99] line-clamp-2 mt-0.5">{submission.projectDescription}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5EEFA] text-xs">
                    <div className="flex items-center gap-3">
                      {isSafeExternalUrl(submission.githubUrl) && (
                        <a href={submission.githubUrl} target="_blank" rel="noopener noreferrer" className="text-[#0F274A] font-semibold inline-flex items-center gap-1">
                          <GitBranch className="w-3.5 h-3.5 text-[#1D4ED8]" /> GitHub
                        </a>
                      )}
                      {isSafeExternalUrl(submission.liveUrl) && (
                        <a href={submission.liveUrl} target="_blank" rel="noopener noreferrer" className="text-[#1D4ED8] font-semibold inline-flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5" /> Live
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void toggleSubmissionCheck(submission.id, !isChecked)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${
                          isChecked ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]' : 'bg-white text-[#0F274A] border-[#C7D7EE]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isChecked ? 'Checked' : 'Check'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openDrawer(submission, assignment)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F274A] bg-[#EFF6FF] rounded-lg"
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
      )}

      {/* Evaluation Drawer */}
      <SlideDrawer
        open={Boolean(selectedSub)}
        onClose={() => setSelectedSub(null)}
        title={selectedSub?.submission.projectTitle || 'Submission Review'}
        subtitle={
          selectedSub
            ? `${selectedSub.submission.studentName} · Submitted ${formatDateTime(selectedSub.submission.submittedAt)}`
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
                  {selectedSub.assignment?.title || 'Student Project'}
                </div>
              </div>
              <StatusBadge status={selectedSub.submission.evaluationStatus} />
            </div>

            <div>
              <div className="text-xs font-semibold text-[#476285] mb-1.5">
                Project Description
              </div>
              <p className="text-sm leading-relaxed text-[#0F274A] whitespace-pre-line">
                {selectedSub.submission.projectDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isSafeExternalUrl(selectedSub.submission.githubUrl) && (
                <a
                  href={selectedSub.submission.githubUrl}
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
              {isSafeExternalUrl(selectedSub.submission.liveUrl) && (
                <a
                  href={selectedSub.submission.liveUrl}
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
                <label htmlFor="sub-eval-marks" className={labelClass}>
                  Marks (out of {selectedSub.assignment?.maxMarks || 100})
                </label>
                <input
                  id="sub-eval-marks"
                  type="number"
                  min={0}
                  max={selectedSub.assignment?.maxMarks || 100}
                  value={evalMarks}
                  onChange={(e) => setEvalMarks(Number(e.target.value))}
                  className={`${inputClass} w-32 font-mono tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="sub-eval-fb" className={labelClass}>
                  Instructor Feedback
                </label>
                <textarea
                  id="sub-eval-fb"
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
        open={Boolean(previewPhoto)}
        src={previewPhoto?.src}
        title={previewPhoto?.name || ''}
        subtitle={previewPhoto?.subtitle}
        onClose={() => setPreviewPhoto(null)}
      />
    </div>
  );
}
