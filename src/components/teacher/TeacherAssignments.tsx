import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  FolderKanban,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  formatShortDate,
  isAssignmentDeadlineOver,
  matchesClassScope,
  sortAssignmentsNewestFirst,
} from '../../utils/academicLogic';
import { toLocalDateTimeInput } from '../../utils/security';
import type { Assignment, TeacherNavPage } from '../../types/academic';
import {
  btnEmeraldClass,
  btnSecondaryClass,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  SectionTabBar,
  SectionTabButton,
  StatusBadge,
} from '../ui/Primitives';
import { ManualAssignmentForm } from './ManualAssignmentForm';

interface TeacherAssignmentsProps {
  globalSearch: string;
  onOpenCreateAssignment: () => void;
  onEditAssignment: (assignment: Assignment) => void;
  onSelectAssignment: (assignment: Assignment) => void;
  onConvertProposal: (preset: {
    title: string;
    studentIds: string[];
    sourceFormId: string;
    sourceResponseId: string;
  }) => void;
  onNavigate?: (page: TeacherNavPage) => void;
  onOpenShareForm: (formId: string) => void;
}

export function TeacherAssignments({
  globalSearch,
  onEditAssignment,
  onSelectAssignment,
  onNavigate,
}: TeacherAssignmentsProps) {
  const {
    activeClass,
    assignments,
    deleteAssignment,
    updateAssignmentSchedule,
    pushToast,
  } = useCampus();

  const [subView, setSubView] = useState<'list' | 'create_manual'>('list');
  const [statusTab, setStatusTab] = useState<'all' | 'open' | 'closed'>('all');
  const [search, setSearch] = useState('');

  // Edit schedule modal state
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [startInput, setStartInput] = useState('');
  const [deadlineInput, setDeadlineInput] = useState('');
  const [presentationInput, setPresentationInput] = useState('');
  const [scheduleError, setScheduleError] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const classTarget = useMemo(
    () => (activeClass ? { id: activeClass.id, name: activeClass.name } : null),
    [activeClass]
  );

  const classScopedAssignments = useMemo(() => {
    return assignments
      .filter((a) => a.status !== 'archived')
      .filter((a) =>
        !classTarget ? true : matchesClassScope(a, classTarget, { includeGlobal: false })
      );
  }, [assignments, classTarget]);

  const counts = useMemo(() => {
    let open = 0;
    let closed = 0;
    for (const a of classScopedAssignments) {
      if (isAssignmentDeadlineOver(a)) closed += 1;
      else open += 1;
    }
    return { all: classScopedAssignments.length, open, closed };
  }, [classScopedAssignments]);

  const filteredAssignments = useMemo(() => {
    const base = classScopedAssignments
      .filter((a) => {
        const closed = isAssignmentDeadlineOver(a);
        if (statusTab === 'open') return !closed;
        if (statusTab === 'closed') return closed;
        return true;
      })
      .filter((a) => {
        if (!effectiveSearch) return true;
        return `${a.title} ${a.projectName || ''} ${a.batchName} ${a.projectType}`
          .toLowerCase()
          .includes(effectiveSearch);
      });
    return sortAssignmentsNewestFirst(base);
  }, [classScopedAssignments, statusTab, effectiveSearch]);

  const copyFormUrl = async (formId: string) => {
    const url = `${window.location.origin}/?form=${encodeURIComponent(formId)}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast('Copied shareable form URL.');
    } catch {
      pushToast(url, 'info');
    }
  };

  const openEditModal = (a: Assignment) => {
    setEditingAssignment(a);
    setStartInput(toLocalDateTimeInput(a.startAt));
    setDeadlineInput(toLocalDateTimeInput(a.deadlineAt));
    setPresentationInput(a.presentationAt ? toLocalDateTimeInput(a.presentationAt).slice(0, 10) : '');
    setScheduleError('');
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssignment) return;
    if (!startInput || !deadlineInput) {
      setScheduleError('Please set both Start Date & Time and Last Date & Time.');
      return;
    }
    const startDate = new Date(startInput);
    const deadlineDate = new Date(deadlineInput);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(deadlineDate.getTime())) {
      setScheduleError('Please enter valid date and time values.');
      return;
    }
    if (deadlineDate.getTime() <= startDate.getTime()) {
      setScheduleError('Deadline must be after the Start Date & Time.');
      return;
    }
    let presentationIso: string | undefined;
    if (presentationInput) {
      const presDate = new Date(`${presentationInput}T14:00:00.000Z`);
      if (Number.isNaN(presDate.getTime())) {
        setScheduleError('Please enter a valid presentation date.');
        return;
      }
      presentationIso = presDate.toISOString();
    }

    setScheduleError('');
    setSavingSchedule(true);
    try {
      await updateAssignmentSchedule(editingAssignment.id, {
        startAt: startDate.toISOString(),
        deadlineAt: deadlineDate.toISOString(),
        presentationAt: presentationIso,
      });
      setEditingAssignment(null);
    } finally {
      setSavingSchedule(false);
    }
  };

  if (subView === 'create_manual') {
    return (
      <ManualAssignmentForm
        onCancel={() => setSubView('list')}
        onCreated={() => setSubView('list')}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
            Assignments Management
          </h2>
          {activeClass && (
            <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
              {activeClass.name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('forms')}
              className={btnSecondaryClass}
            >
              <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" />
              <span>Assignment Forms</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubView('create_manual')}
            aria-label="Create new assignment"
            className={btnEmeraldClass}
          >
            <Plus className="w-4 h-4" />
            <span>Create Assignment</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SectionTabBar ariaLabel="Filter assignments by status">
          <SectionTabButton
            active={statusTab === 'all'}
            onClick={() => setStatusTab('all')}
            icon={FolderKanban}
            label="All"
            count={counts.all}
          />
          <SectionTabButton
            active={statusTab === 'open'}
            onClick={() => setStatusTab('open')}
            icon={Clock}
            label="Open"
            count={counts.open}
          />
          <SectionTabButton
            active={statusTab === 'closed'}
            onClick={() => setStatusTab('closed')}
            icon={CheckCircle2}
            label="Closed"
            count={counts.closed}
          />
        </SectionTabBar>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assignments…"
            className="w-full pl-10 pr-4 py-2 text-xs bg-[#FFFFFF] border border-[#DCE7F7] rounded-full text-[#0F274A] placeholder:text-[#7D95B5] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 shadow-xs"
          />
        </div>
      </div>

      {filteredAssignments.length === 0 ? (
        <EmptyState
          icon={FolderPlus}
          title={activeClass ? `No assignments in ${activeClass.name}` : 'No assignments yet'}
          description="Click 'Create Assignment' above to publish a class assignment, or create an Assignment Form from the Forms page."
          actionLabel="Create Assignment"
          onAction={() => setSubView('create_manual')}
        />
      ) : (
        <div className="space-y-3">
          {filteredAssignments.map((a) => {
            const isClosed = isAssignmentDeadlineOver(a);

            return (
              <div
                key={a.id}
                className="bg-white border border-[#DCE7F7] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs hover:border-[#1D4ED8] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      a.assignmentMode === 'form_proposal'
                        ? 'bg-[#EEF2FF] text-[#4338CA]'
                        : 'bg-[#EFF6FF] text-[#1D4ED8]'
                    }`}
                  >
                    {a.assignmentMode === 'form_proposal' ? (
                      <FileSpreadsheet className="w-5 h-5" />
                    ) : (
                      <FolderPlus className="w-5 h-5" />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectAssignment(a)}
                    className="min-w-0 text-left flex-1 cursor-pointer group"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[#1D4ED8]">
                      <span>
                        {a.assignmentMode === 'form_proposal' ? 'Assignment Form' : 'Manual Assignment'}
                      </span>
                      <span className="text-[#C7D7EE]">·</span>
                      <span className="text-[#526F99]">{a.batchName}</span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#0F274A] group-hover:text-[#1D4ED8] truncate transition-colors">
                      {a.title}
                    </h3>
                    {a.projectName && (
                      <p className="text-xs text-[#526F99] truncate mt-0.5">
                        Topic: {a.projectName}
                      </p>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  <div className="hidden lg:flex items-center gap-4 text-xs font-mono text-[#526F99]">
                    <div>Start: <strong className="text-[#0F274A]">{formatShortDate(a.startAt)}</strong></div>
                    <div>Last: <strong className="text-[#0F274A]">{formatShortDate(a.deadlineAt)}</strong></div>
                    <div>Demo: <strong className="text-[#0F274A]">{a.presentationAt ? formatShortDate(a.presentationAt) : 'TBA'}</strong></div>
                  </div>

                  <StatusBadge
                    status={isClosed ? 'overdue' : a.status}
                    labelOverride={isClosed ? 'Closed' : 'Open'}
                  />

                  <div className="flex items-center gap-1">
                    {a.sourceFormId && (
                      <button
                        type="button"
                        onClick={() => void copyFormUrl(a.sourceFormId!)}
                        aria-label={`Copy form link for ${a.title}`}
                        title="Copy Public Form URL"
                        className="p-1.5 rounded-lg text-[#526F99] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(a)}
                      aria-label={`Edit schedule for ${a.title}`}
                      title="Edit Schedule & Dates"
                      className="p-1.5 rounded-lg text-[#526F99] hover:text-[#0F274A] hover:bg-[#EFF6FF] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteAssignment(a.id)}
                      aria-label={`Delete ${a.title}`}
                      title="Delete Assignment"
                      className="p-1.5 rounded-lg text-[#526F99] hover:text-[#DC2626] hover:bg-[#FEE2E2]/50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Schedule Modal */}
      <Modal
        open={Boolean(editingAssignment)}
        onClose={() => setEditingAssignment(null)}
        title={editingAssignment ? `Edit Schedule: ${editingAssignment.title}` : 'Edit Assignment Schedule'}
        subtitle="Modify start date, deadline, and presentation date anytime."
        maxWidth="max-w-md"
      >
        {editingAssignment && (
          <form onSubmit={handleSaveSchedule} className="space-y-4">
            {scheduleError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
                {scheduleError}
              </div>
            )}
            <div>
              <label htmlFor="edit-start" className={labelClass}>Start Date &amp; Time</label>
              <input
                id="edit-start"
                type="datetime-local"
                value={startInput}
                onChange={(e) => {
                  setStartInput(e.target.value);
                  if (scheduleError) setScheduleError('');
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edit-deadline" className={labelClass}>Last Date &amp; Time (Deadline)</label>
              <input
                id="edit-deadline"
                type="datetime-local"
                value={deadlineInput}
                onChange={(e) => {
                  setDeadlineInput(e.target.value);
                  if (scheduleError) setScheduleError('');
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edit-pres" className={labelClass}>Presentation Date</label>
              <input
                id="edit-pres"
                type="date"
                value={presentationInput}
                onChange={(e) => {
                  setPresentationInput(e.target.value);
                  if (scheduleError) setScheduleError('');
                }}
                className={inputClass}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5EEFA]">
              <button
                type="button"
                onClick={() => {
                  const target = editingAssignment;
                  setEditingAssignment(null);
                  onEditAssignment(target);
                }}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Edit full assignment details →
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditingAssignment(null)} className={btnSecondaryClass}>
                  Cancel
                </button>
                <button type="submit" disabled={savingSchedule} className={btnEmeraldClass}>
                  {savingSchedule ? 'Saving…' : 'Save Schedule'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
