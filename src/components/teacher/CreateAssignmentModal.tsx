import React, { useMemo, useState } from 'react';
import { Calendar, CalendarClock, FileText, Presentation } from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import { normalizeBatchSlug } from '../../utils/academicLogic';
import type { Assignment } from '../../types/academic';
import { btnEmeraldClass, btnSecondaryClass, inputClass, labelClass, Modal } from '../ui/Primitives';

interface CreateAssignmentModalProps {
  open: boolean;
  onClose: () => void;
  initialAssignment?: Assignment | null;
  presetStudentIds?: string[];
  presetTitle?: string;
  sourceFormId?: string;
  sourceResponseId?: string;
  onSaved?: (assignment: Assignment) => void;
}

export function CreateAssignmentModal({
  open,
  onClose,
  initialAssignment,
  presetStudentIds,
  presetTitle,
  sourceFormId,
  sourceResponseId,
  onSaved,
}: CreateAssignmentModalProps) {
  const { batches, students, activeClass, settings, account, saveAssignment } = useCampus();

  const classOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; course?: string }>();
    for (const b of batches) {
      if (b.name?.trim()) {
        map.set(b.name.trim().toLowerCase(), { id: b.id, name: b.name.trim(), course: b.course });
      }
    }
    for (const s of students) {
      const name = s.batchName?.trim();
      if (name && s.batchId !== 'all' && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), {
          id: s.batchId || `batch_${normalizeBatchSlug(name)}`,
          name,
          course: s.course,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [batches, students]);

  const [title, setTitle] = useState(initialAssignment?.title || presetTitle || '');
  const [batchId, setBatchId] = useState(
    initialAssignment?.batchId || activeClass?.id || batches[0]?.id || 'all'
  );
  const [startDate, setStartDate] = useState(initialAssignment?.startAt ? initialAssignment.startAt.slice(0, 10) : '');
  const [deadlineDate, setDeadlineDate] = useState(
    initialAssignment?.deadlineAt ? initialAssignment.deadlineAt.slice(0, 10) : ''
  );
  const [presentationDate, setPresentationDate] = useState(
    initialAssignment?.presentationAt ? initialAssignment.presentationAt.slice(0, 10) : ''
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isProposalConversion = Boolean(sourceResponseId || initialAssignment?.assignmentMode === 'form_proposal');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 2) {
      setError('Please enter the assignment name.');
      return;
    }
    if (!startDate) {
      setError('Please select a start date.');
      return;
    }
    if (!deadlineDate) {
      setError('Please select a last date.');
      return;
    }
    if (new Date(deadlineDate).getTime() < new Date(startDate).getTime()) {
      setError('Last date cannot be earlier than the start date.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const selectedBatch = batchId === 'all' ? undefined : classOptions.find((b) => b.id === batchId);
      const startIso = new Date(`${startDate}T09:00:00.000Z`).toISOString();
      const deadlineIso = new Date(`${deadlineDate}T23:59:00.000Z`).toISOString();
      const presentationIso = presentationDate
        ? new Date(`${presentationDate}T14:00:00.000Z`).toISOString()
        : undefined;

      const next: Assignment = {
        id: initialAssignment?.id || makeId('asgn'),
        title: title.trim(),
        projectName: initialAssignment?.projectName,
        summary: initialAssignment?.summary || '',
        instructions: initialAssignment?.instructions || '',
        requirements: initialAssignment?.requirements || [],
        course: selectedBatch?.course || initialAssignment?.course || 'Web & Mobile App Development',
        batchId: selectedBatch?.id || (batchId === 'all' ? 'all' : initialAssignment?.batchId || 'all'),
        batchName:
          selectedBatch?.name ||
          (batchId === 'all' ? 'All Batches' : initialAssignment?.batchName || 'All Batches'),
        targetStudentIds:
          presetStudentIds !== undefined
            ? presetStudentIds
            : initialAssignment?.targetStudentIds || [],
        projectType: isProposalConversion ? 'Form Proposal' : 'Manual Assignment',
        startAt: startIso,
        deadlineAt: deadlineIso,
        presentationAt: presentationIso,
        timezone: settings.timezone,
        maxMarks: initialAssignment?.maxMarks ?? 100,
        rubric: initialAssignment?.rubric || [],
        allowedFileTypes: initialAssignment?.allowedFileTypes || [],
        maxFileSizeMb: initialAssignment?.maxFileSizeMb ?? settings.defaultMaxFileMb,
        requireGithub: false,
        requireLiveUrl: false,
        attachments: initialAssignment?.attachments || [],
        latePolicy: initialAssignment?.latePolicy || settings.defaultLatePolicy,
        allowResubmission: true,
        status: 'published',
        assignmentMode: isProposalConversion ? 'form_proposal' : 'class',
        sourceFormId: sourceFormId || initialAssignment?.sourceFormId,
        sourceResponseId: sourceResponseId || initialAssignment?.sourceResponseId,
        createdBy: account?.uid || 'teacher_root',
        createdAt: initialAssignment?.createdAt || new Date().toISOString(),
      };

      await saveAssignment(next, true);
      onSaved?.(next);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        initialAssignment
          ? 'Edit Assignment'
          : isProposalConversion
          ? 'Assign Student Project'
          : 'New Class Assignment'
      }
      subtitle={
        isProposalConversion
          ? 'Set the target class, start date, last date, and presentation date for this student proposal.'
          : 'Select the target class and schedule dates to publish the assignment.'
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="asgn-title" className={labelClass}>
            Assignment Name <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative">
            <FileText className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="asgn-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., E-Commerce Storefront Project"
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="asgn-start" className={labelClass}>
              Start Date <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="asgn-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="asgn-due" className={labelClass}>
              Last Date <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <CalendarClock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="asgn-due"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="asgn-batch" className={labelClass}>
            Target Class / Batch
          </label>
          <select
            id="asgn-batch"
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className={inputClass}
          >
            <option value="all">All Classes</option>
            {classOptions.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="asgn-pres" className={labelClass}>
            Presentation Date
          </label>
          <div className="relative">
            <Presentation className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="asgn-pres"
              type="date"
              value={presentationDate}
              onChange={(e) => setPresentationDate(e.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E5EEFA]">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={btnEmeraldClass}>
            {saving
              ? 'Saving…'
              : initialAssignment
              ? 'Save Changes'
              : isProposalConversion
              ? 'Assign to Student'
              : 'Publish Assignment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
