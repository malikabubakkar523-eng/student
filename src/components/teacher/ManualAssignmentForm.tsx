import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, CalendarClock, FileText, FolderKanban, Presentation } from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import { normalizeBatchSlug } from '../../utils/academicLogic';
import type { Assignment } from '../../types/academic';
import { btnEmeraldClass, btnSecondaryClass, inputClass, labelClass } from '../ui/Primitives';

export function ManualAssignmentForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (assignment: Assignment) => void;
}) {
  const { batches, students, activeClass, settings, account, saveAssignment, pushToast } = useCampus();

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

  const [title, setTitle] = useState('');
  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [startDateTime, setStartDateTime] = useState('');
  const [lastDateTime, setLastDateTime] = useState('');
  const [presentationDate, setPresentationDate] = useState('');
  const [batchId, setBatchId] = useState(activeClass?.id || batches[0]?.id || 'all');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 2) {
      const msg = 'Assignment Name is required.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }
    if (!projectName.trim()) {
      const msg = 'Project Name / Base Topic is required for manual assignments.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }
    if (!description.trim()) {
      const msg = 'Please enter project instructions / description for students.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }
    if (!startDateTime || !lastDateTime) {
      const msg = 'Start Date & Time and Last Date & Time are required.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }
    const startMs = new Date(startDateTime).getTime();
    const lastMs = new Date(lastDateTime).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(lastMs) || lastMs <= startMs) {
      const msg = 'Last Date & Time must be after Start Date & Time.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const batch = batchId === 'all' ? undefined : classOptions.find((b) => b.id === batchId);
      const cleanDesc = description.trim();
      const next: Assignment = {
        id: makeId('asgn'),
        title: title.trim().slice(0, 155),
        projectName: projectName.trim().slice(0, 195),
        summary: cleanDesc.slice(0, 290),
        instructions: cleanDesc.slice(0, 3950),
        requirements: [],
        course: batch?.course || 'Web & Mobile App Development',
        batchId: batch?.id || 'all',
        batchName: batch?.name || 'All Batches',
        targetStudentIds: [],
        projectType: 'Manual Assignment',
        startAt: new Date(startDateTime).toISOString(),
        deadlineAt: new Date(lastDateTime).toISOString(),
        presentationAt: presentationDate
          ? new Date(`${presentationDate}T14:00:00.000Z`).toISOString()
          : undefined,
        timezone: settings.timezone,
        maxMarks: 100,
        rubric: [],
        allowedFileTypes: [],
        maxFileSizeMb: settings.defaultMaxFileMb,
        requireGithub: false,
        requireLiveUrl: false,
        attachments: [],
        latePolicy: settings.defaultLatePolicy,
        allowResubmission: true,
        status: 'published',
        assignmentMode: 'class',
        createdBy: account?.uid || 'teacher_root',
        createdAt: new Date().toISOString(),
      };
      await saveAssignment(next, true);
      onCreated(next);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not publish assignment.';
      setError(msg);
      pushToast('Failed to publish manual assignment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onCancel} className={`${btnSecondaryClass} shrink-0`}>
            <ArrowLeft className="w-4 h-4" />
            Assignments
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#0F274A] truncate">
              Manual Assignment — Class Brief
            </h2>
            <p className="text-xs text-[#526F99]">
              Define the assignment name, teacher-chosen base project topic, description, and schedule.
            </p>
          </div>
        </div>
        <button type="submit" disabled={saving} className={`${btnEmeraldClass} shrink-0 self-start sm:self-auto`}>
          {saving ? 'Publishing…' : 'Publish Assignment'}
        </button>
      </div>

      <div className="bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
        <div className="h-2 bg-[#1D4ED8]" />
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="man-title" className={labelClass}>
              Assignment Name <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="man-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Assignment 07 — Full-Stack Task Manager"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="man-project" className={labelClass}>
              Project Name / Base Topic <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <FolderKanban className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="man-project"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., Build a responsive Kanban Board with local/Firebase sync"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="man-desc" className={labelClass}>
              Project Description &amp; Requirements <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="man-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the core requirements, UI expectations, and deliverables…"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="man-start" className={labelClass}>
                Start Date &amp; Time <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="man-start"
                  type="datetime-local"
                  value={startDateTime}
                  onChange={(e) => setStartDateTime(e.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="man-last" className={labelClass}>
                Last Date &amp; Time <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <CalendarClock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="man-last"
                  type="datetime-local"
                  value={lastDateTime}
                  onChange={(e) => setLastDateTime(e.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="man-pres" className={labelClass}>
                Presentation Date (Optional)
              </label>
              <div className="relative">
                <Presentation className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="man-pres"
                  type="date"
                  value={presentationDate}
                  onChange={(e) => setPresentationDate(e.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="man-batch" className={labelClass}>
                Assigned Class / Batch
              </label>
              <select
                id="man-batch"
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
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E5EEFA]">
            <button type="button" onClick={onCancel} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnEmeraldClass}>
              {saving ? 'Publishing…' : 'Publish Manual Assignment'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
