import React, { useCallback, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImagePlus,
  Link2,
  Megaphone,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import { getUniqueFormUrl } from '../../utils/academicLogic';
import { fileToCompressedDataUrl } from '../../utils/imageUpload';
import type { Assignment, FormDefinition, FormQuestion, FormQuestionType } from '../../types/academic';
import {
  btnEmeraldClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
} from '../ui/Primitives';

const FIELD_TYPES: Array<{ value: FormQuestionType; label: string; hint: string }> = [
  { value: 'short_answer', label: 'Short Answer (Text)', hint: 'Accepts text' },
  { value: 'long_answer', label: 'Long Answer (Paragraph)', hint: 'Accepts long text' },
  { value: 'number', label: 'Number (0–9 Only)', hint: 'Strictly numeric input' },
  { value: 'email', label: 'Email Address', hint: 'Valid email format' },
  { value: 'phone', label: 'Phone / WhatsApp', hint: 'Phone number format' },
  { value: 'url', label: 'Website / URL Link', hint: 'Must start with http(s)://' },
  { value: 'multiple_choice', label: 'Multiple Choice', hint: 'Single option' },
  { value: 'checkboxes', label: 'Checkboxes', hint: 'Multiple options' },
  { value: 'dropdown', label: 'Dropdown', hint: 'Select from list' },
  { value: 'linear_rating', label: 'Linear Rating (1–5)', hint: 'Numeric scale 1–5' },
  { value: 'file_upload', label: 'GitHub / Drive URL', hint: 'Shareable http(s) link' },
  { value: 'date', label: 'Date', hint: 'Calendar date picker' },
  { value: 'section', label: 'Section Heading', hint: 'Visual divider' },
];

const BuilderQuestionCard = React.memo(function BuilderQuestionCard({
  q,
  idx,
  onUpdate,
  onMove,
  onRemove,
  onUploadImage,
}: {
  q: FormQuestion;
  idx: number;
  onUpdate: (id: string, patch: Partial<FormQuestion>) => void;
  onMove: (idx: number, dir: -1 | 1) => void;
  onRemove: (id: string) => void;
  onUploadImage: (qId: string, e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const needsOptions =
    q.type === 'multiple_choice' || q.type === 'checkboxes' || q.type === 'dropdown';
  return (
    <div className="bg-white border border-[#DCE7F7] rounded-xl p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          value={q.label}
          onChange={(e) => onUpdate(q.id, { label: e.target.value })}
          placeholder={q.type === 'section' ? 'Section heading' : 'Input field label'}
          className={`${inputClass} flex-1 font-medium`}
        />
        <select
          aria-label="Field type"
          value={q.type}
          onChange={(e) => {
            const nextType = e.target.value as FormQuestionType;
            onUpdate(q.id, {
              type: nextType,
              options:
                nextType === 'multiple_choice' || nextType === 'checkboxes' || nextType === 'dropdown'
                  ? q.options || ['', '']
                  : undefined,
            });
          }}
          className={`${inputClass} sm:w-56`}
        >
          {FIELD_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-[#526F99]">
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#DCE7F7] font-medium text-[#1D4ED8]">
          {FIELD_TYPES.find((t) => t.value === q.type)?.hint || 'Custom input'}
        </span>
      </div>

      {q.imageUrl && (
        <div className="relative rounded-lg overflow-hidden border border-[#DCE7F7] bg-[#FFFFFF] p-2">
          <img src={q.imageUrl} alt={q.label || 'Question visual'} className="max-h-44 rounded object-contain mx-auto" />
          <button
            type="button"
            onClick={() => onUpdate(q.id, { imageUrl: undefined })}
            aria-label="Remove question image"
            className="absolute top-2 right-2 p-1 rounded-full bg-white/90 text-[#DC2626] shadow cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {needsOptions && (
        <div className="space-y-2 pl-2">
          {(q.options || []).map((opt, oi) => (
            <div key={oi} className="flex items-center gap-2">
              <input
                value={opt}
                onChange={(e) => {
                  const nextOpts = [...(q.options || [])];
                  nextOpts[oi] = e.target.value;
                  onUpdate(q.id, { options: nextOpts });
                }}
                placeholder={`Option ${oi + 1}`}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() =>
                  onUpdate(q.id, { options: (q.options || []).filter((_, i) => i !== oi) })
                }
                aria-label="Remove option"
                className="p-2 text-[#526F99] hover:text-[#DC2626] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onUpdate(q.id, { options: [...(q.options || []), ''] })}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            + Add option
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5EEFA]">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onMove(idx, -1)} aria-label="Move up" className="p-1.5 text-[#526F99] hover:text-[#0F274A] cursor-pointer">
            <ArrowUp className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => onMove(idx, 1)} aria-label="Move down" className="p-1.5 text-[#526F99] hover:text-[#0F274A] cursor-pointer">
            <ArrowDown className="w-4 h-4" />
          </button>
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{q.imageUrl ? 'Replace Pic' : 'Add Pic'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => onUploadImage(q.id, e)} className="hidden" />
          </label>
        </div>

        <div className="flex items-center gap-4">
          {q.type !== 'section' && (
            <label className="flex items-center gap-1.5 text-xs text-[#1E3A6B] cursor-pointer">
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => onUpdate(q.id, { required: e.target.checked })}
                className="accent-[#1D4ED8]"
              />
              Required
            </label>
          )}
          <button
            type="button"
            onClick={() => onRemove(q.id)}
            aria-label="Delete field"
            className="p-1.5 text-[#526F99] hover:text-[#DC2626] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

export function FormAssignmentBuilder({
  onCancel,
  onPublished,
  onOpenShareForm,
  onSendFormToAnnouncements,
}: {
  onCancel: () => void;
  onPublished: (assignment: Assignment) => void;
  onOpenShareForm: (formId: string) => void;
  onSendFormToAnnouncements?: (preset: {
    formId: string;
    formTitle: string;
    formUrl: string;
    batchName: string;
  }) => void;
}) {
  const { batches, activeClass, settings, account, saveForm, saveAssignment, pushToast } = useCampus();

  const [assignmentName, setAssignmentName] = useState('');
  const [startDateTime, setStartDateTime] = useState('');
  const [lastDateTime, setLastDateTime] = useState('');
  const [presentationDate, setPresentationDate] = useState('');
  const [batchId, setBatchId] = useState(activeClass?.id || batches[0]?.id || 'all');
  const [formDescription, setFormDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState<string>('');
  const [questions, setQuestions] = useState<FormQuestion[]>([
    { id: makeId('q'), type: 'short_answer', label: '', required: true },
  ]);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<{
    form: FormDefinition;
    assignment: Assignment;
    url: string;
  } | null>(null);

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 900, 0.78);
      setBannerUrl(dataUrl);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Could not read that image. Please choose a valid JPG or PNG.',
        'error'
      );
    }
    e.target.value = '';
  };

  const updateQuestion = useCallback((id: string, patch: Partial<FormQuestion>) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }, []);

  const handleQuestionImageUpload = useCallback(
    async (qId: string, e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await fileToCompressedDataUrl(file, 720, 0.75);
        updateQuestion(qId, { imageUrl: dataUrl });
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Could not attach question image.', 'error');
      }
      e.target.value = '';
    },
    [pushToast, updateQuestion]
  );

  const addQuestion = useCallback((type: FormQuestionType = 'short_answer') => {
    setQuestions((prev) => [
      ...prev,
      {
        id: makeId('q'),
        type,
        label: '',
        required: type !== 'section',
        options:
          type === 'multiple_choice' || type === 'checkboxes' || type === 'dropdown'
            ? ['', '']
            : undefined,
      },
    ]);
  }, []);

  const moveQuestion = useCallback((idx: number, dir: -1 | 1) => {
    setQuestions((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  }, []);

  const removeQuestion = useCallback((id: string) => {
    setQuestions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleGenerateAndPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentName.trim() || assignmentName.trim().length < 2) {
      const msg = 'Assignment Name is required before creating the form.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }
    if (!startDateTime || !lastDateTime) {
      const msg = 'Both Start Date & Time and Last Date & Time are required.';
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
    const cleanQuestions = questions
      .map((q) => {
        const needsOptions =
          q.type === 'multiple_choice' || q.type === 'checkboxes' || q.type === 'dropdown';
        return {
          ...q,
          label: q.label.trim(),
          ...(needsOptions
            ? { options: (q.options || []).map((o) => o.trim()).filter(Boolean) }
            : {}),
        };
      })
      .filter((q) => q.label.length > 0);
    if (cleanQuestions.length === 0) {
      const msg = 'Please include at least one form input field with a label.';
      setError(msg);
      pushToast(msg, 'error');
      return;
    }
    const emptyChoice = cleanQuestions.find(
      (q) =>
        (q.type === 'multiple_choice' || q.type === 'checkboxes' || q.type === 'dropdown') &&
        (!q.options || q.options.length === 0)
    );
    if (emptyChoice) {
      const msg = `Please enter at least one option for "${emptyChoice.label}".`;
      setError(msg);
      pushToast(msg, 'error');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const batch = batchId === 'all' ? undefined : batches.find((b) => b.id === batchId);
      const resolvedBatchId = batch?.id || 'all';
      const resolvedBatchName = batch?.name || 'All Batches';
      const formId = makeId('form');
      const assignmentId = makeId('asgn');
      const startIso = new Date(startDateTime).toISOString();
      const deadlineIso = new Date(lastDateTime).toISOString();
      const presentationIso = presentationDate
        ? new Date(`${presentationDate}T14:00:00.000Z`).toISOString()
        : undefined;

      const cleanName = assignmentName.trim().slice(0, 155);
      const cleanDesc = formDescription.trim().slice(0, 1450);

      const formObj: FormDefinition = {
        id: formId,
        title: `${cleanName} — Form`.slice(0, 175),
        description: cleanDesc,
        ...(bannerUrl ? { bannerUrl } : {}),
        status: 'published',
        batchName: resolvedBatchName,
        allowMultipleResponses: true,
        restrictToAssigned: false,
        isProjectProposalForm: true,
        linkedAssignmentId: assignmentId,
        opensAt: startIso,
        closesAt: deadlineIso,
        questions: cleanQuestions,
        createdAt: new Date().toISOString(),
        createdBy: account?.uid || 'teacher_root',
      };

      const assignmentObj: Assignment = {
        id: assignmentId,
        title: cleanName,
        summary: cleanDesc.slice(0, 290),
        instructions: cleanDesc,
        requirements: [],
        course: batch?.course || 'Web & Mobile App Development',
        batchId: resolvedBatchId,
        batchName: resolvedBatchName,
        targetStudentIds: [],
        projectType: 'Form Assignment',
        startAt: startIso,
        deadlineAt: deadlineIso,
        ...(presentationIso ? { presentationAt: presentationIso } : {}),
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
        assignmentMode: 'form_proposal',
        sourceFormId: formId,
        createdBy: account?.uid || 'teacher_root',
        createdAt: new Date().toISOString(),
      };

      await Promise.all([saveForm(formObj), saveAssignment(assignmentObj, true)]);

      const url = getUniqueFormUrl(formId);
      setGeneratedResult({ form: formObj, assignment: assignmentObj, url });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not publish form assignment. Please verify your connection and permissions.';
      setError(msg);
      pushToast('Failed to publish form assignment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const copyGeneratedUrl = async () => {
    if (!generatedResult) return;
    try {
      await navigator.clipboard.writeText(generatedResult.url);
      pushToast('Public Form URL copied to clipboard.');
    } catch {
      pushToast(generatedResult.url, 'info');
    }
  };

  if (generatedResult) {
    return (
      <div className="max-w-2xl mx-auto py-6">
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#1D4ED8]">
              Public Form URL Ready
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#0F274A]">
              {generatedResult.assignment.title}
            </h2>
            <p className="mt-1.5 text-sm text-[#476285]">
              Share this public form URL with {generatedResult.assignment.batchName} students. Students pick their own project in the form and submit the finished project under the linked assignment.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#C7D7EE] flex flex-col sm:flex-row items-center gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1 w-full text-left">
              <Link2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <input
                type="text"
                readOnly
                value={generatedResult.url}
                aria-label="Generated public form URL"
                className="w-full bg-transparent font-mono text-xs text-[#0F274A] focus:outline-none truncate"
              />
            </div>
            <button type="button" onClick={() => void copyGeneratedUrl()} className={btnEmeraldClass}>
              <Copy className="w-3.5 h-3.5" />
              Copy URL
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenShareForm(generatedResult.form.id)}
              className={btnSecondaryClass}
            >
              <ExternalLink className="w-4 h-4" />
              Open Public Form
            </button>
            {onSendFormToAnnouncements && (
              <button
                type="button"
                onClick={() =>
                  onSendFormToAnnouncements({
                    formId: generatedResult.form.id,
                    formTitle: generatedResult.form.title,
                    formUrl: generatedResult.url,
                    batchName: generatedResult.form.batchName,
                  })
                }
                className={btnSecondaryClass}
              >
                <Megaphone className="w-4 h-4 text-[#1D4ED8]" />
                Send URL to Announcements
              </button>
            )}
            <button
              type="button"
              onClick={() => onPublished(generatedResult.assignment)}
              className={btnEmeraldClass}
            >
              Back to Forms
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleGenerateAndPublish} className="space-y-5 max-w-5xl">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onCancel} className={`${btnSecondaryClass} shrink-0`}>
            <ArrowLeft className="w-4 h-4" />
            All Forms
          </button>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A] truncate">
            Assignment Form Builder
          </h2>
        </div>

        <button type="submit" disabled={saving} className={`${btnEmeraldClass} shrink-0 self-start sm:self-auto`}>
          <Sparkles className="w-4 h-4" />
          {saving ? 'Generating…' : 'Generate & Publish Form URL'}
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Required Assignment Configuration Card */}
      <div className="bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
        <div className="h-2 bg-[#1D4ED8]" />
        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="fab-name" className={labelClass}>
                Assignment Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="fab-name"
                value={assignmentName}
                onChange={(e) => setAssignmentName(e.target.value)}
                placeholder="e.g., Week 6 Student Choice Web Application"
                className={`${inputClass} text-base font-semibold`}
              />
            </div>

            <div>
              <label htmlFor="fab-start" className={labelClass}>
                Start Date &amp; Time <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="fab-start"
                type="datetime-local"
                value={startDateTime}
                onChange={(e) => setStartDateTime(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="fab-last" className={labelClass}>
                Last Date &amp; Time (Deadline) <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="fab-last"
                type="datetime-local"
                value={lastDateTime}
                onChange={(e) => setLastDateTime(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="fab-pres" className={labelClass}>
                Presentation Date (Optional)
              </label>
              <input
                id="fab-pres"
                type="date"
                value={presentationDate}
                onChange={(e) => setPresentationDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="fab-batch" className={labelClass}>
                Target Class / Batch
              </label>
              <select
                id="fab-batch"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className={inputClass}
              >
                <option value="all">All Classes</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="fab-desc" className={labelClass}>
                Form Instructions for Students
              </label>
              <textarea
                id="fab-desc"
                rows={2}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Write instructions for students…"
                className={inputClass}
              />
            </div>
          </div>

          {/* Banner Image Upload */}
          <div className="pt-3 border-t border-[#E5EEFA] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className={`${btnSecondaryClass} cursor-pointer`}>
                <ImagePlus className="w-4 h-4 text-[#1D4ED8]" />
                <span>{bannerUrl ? 'Change Form Picture' : 'Add Form Picture / Banner'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleBannerUpload} className="hidden" />
              </label>
              {bannerUrl && (
                <button
                  type="button"
                  onClick={() => setBannerUrl('')}
                  className="text-xs font-semibold text-[#DC2626] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Remove picture
                </button>
              )}
            </div>
            <span className="text-[11px] text-[#526F99]">Optional header image shown on the public form</span>
          </div>

          {bannerUrl && (
            <div className="rounded-xl overflow-hidden border border-[#DCE7F7] bg-[#FFFFFF]">
              <img src={bannerUrl} alt="Form banner preview" className="w-full max-h-52 object-cover" />
            </div>
          )}
        </div>
      </div>

      {/* Form Input Fields Builder */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#0F274A]">
            Form Input Fields ({questions.length})
          </h3>
          <span className="text-xs text-[#526F99]">Customize questions or attach reference pictures</span>
        </div>

        {questions.map((q, idx) => (
          <BuilderQuestionCard
            key={q.id}
            q={q}
            idx={idx}
            onUpdate={updateQuestion}
            onMove={moveQuestion}
            onRemove={removeQuestion}
            onUploadImage={handleQuestionImageUpload}
          />
        ))}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" onClick={() => addQuestion('short_answer')} className={btnSecondaryClass}>
            <Plus className="w-4 h-4" /> Text
          </button>
          <button type="button" onClick={() => addQuestion('number')} className={btnSecondaryClass}>
            + Number
          </button>
          <button type="button" onClick={() => addQuestion('email')} className={btnSecondaryClass}>
            + Email
          </button>
          <button type="button" onClick={() => addQuestion('phone')} className={btnSecondaryClass}>
            + Phone
          </button>
          <button type="button" onClick={() => addQuestion('long_answer')} className={btnSecondaryClass}>
            + Long Answer
          </button>
          <button type="button" onClick={() => addQuestion('multiple_choice')} className={btnSecondaryClass}>
            + Multiple Choice
          </button>
          <button type="button" onClick={() => addQuestion('url')} className={btnSecondaryClass}>
            + URL Link
          </button>
        </div>
      </div>
    </form>
  );
}
