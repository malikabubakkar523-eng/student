import React, { useCallback, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  ImagePlus,
  Link2,
  Megaphone,
  Pencil,
  Plus,
  Save,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import {
  downloadCsv,
  formatDateTime,
  formatShortDate,
  getUniqueFormUrl,
  isSafeExternalUrl,
  matchesClassScope,
} from '../../utils/academicLogic';
import { fileToCompressedDataUrl } from '../../utils/imageUpload';
import { isSafeImageDataOrUrl, validateFormAnswerByType } from '../../utils/security';
import type { FormDefinition, FormQuestion, FormQuestionType, FormResponse } from '../../types/academic';
import {
  btnEmeraldClass,
  btnSecondaryClass,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  SlideDrawer,
  StatusBadge,
} from '../ui/Primitives';
import { FormAssignmentBuilder } from './FormAssignmentBuilder';

const QUESTION_TYPES: Array<{ value: FormQuestionType; label: string; hint: string }> = [
  { value: 'short_answer', label: 'Short answer (Text)', hint: 'Accepts text' },
  { value: 'long_answer', label: 'Paragraph (Long text)', hint: 'Multi-line text' },
  { value: 'number', label: 'Number (0–9 only)', hint: 'Strictly numeric input' },
  { value: 'email', label: 'Email address', hint: 'Valid email format' },
  { value: 'phone', label: 'Phone number', hint: 'Phone number format' },
  { value: 'url', label: 'URL / Website Link', hint: 'Must start with http(s)://' },
  { value: 'multiple_choice', label: 'Multiple choice', hint: 'Single option' },
  { value: 'checkboxes', label: 'Checkboxes', hint: 'Multiple options' },
  { value: 'dropdown', label: 'Dropdown', hint: 'Select from list' },
  { value: 'date', label: 'Date', hint: 'Calendar date picker' },
  { value: 'file_upload', label: 'File / Drive URL', hint: 'Shareable http(s) link' },
  { value: 'linear_rating', label: 'Linear scale (1–5)', hint: 'Numeric scale 1–5' },
  { value: 'section', label: 'Section heading', hint: 'Visual divider' },
];

function columnLetter(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

const QuestionCardEditor = React.memo(function QuestionCardEditor({
  q,
  idx,
  onUpdate,
  onMove,
  onDuplicate,
  onDelete,
  onUploadImage,
}: {
  q: FormQuestion;
  idx: number;
  onUpdate: (id: string, patch: Partial<FormQuestion>) => void;
  onMove: (idx: number, dir: -1 | 1) => void;
  onDuplicate: (idx: number) => void;
  onDelete: (id: string) => void;
  onUploadImage: (qId: string, e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const needsOptions =
    q.type === 'multiple_choice' || q.type === 'checkboxes' || q.type === 'dropdown';

  return (
    <div className="bg-white border border-[#DCE7F7] rounded-xl p-5 space-y-3.5 shadow-xs hover:border-[#93C5FD] transition-colors">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <span className="font-mono text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-1 rounded shrink-0">
          Q{idx + 1}
        </span>
        <input
          value={q.label}
          onChange={(e) => onUpdate(q.id, { label: e.target.value })}
          placeholder={q.type === 'section' ? 'Section heading title' : 'Enter question or field label *'}
          aria-label={`Question ${idx + 1} label`}
          className={`${inputClass} flex-1 font-medium`}
        />
        <select
          aria-label={`Question ${idx + 1} type`}
          value={q.type}
          onChange={(e) => {
            const nextType = e.target.value as FormQuestionType;
            onUpdate(q.id, {
              type: nextType,
              options:
                nextType === 'multiple_choice' ||
                nextType === 'checkboxes' ||
                nextType === 'dropdown'
                  ? q.options || ['', '']
                  : undefined,
              scaleMax: nextType === 'linear_rating' ? 5 : undefined,
            });
          }}
          className={`${inputClass} sm:w-56`}
        >
          {QUESTION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-[#526F99]">
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#DCE7F7] font-medium text-[#1D4ED8]">
          {QUESTION_TYPES.find((t) => t.value === q.type)?.hint || 'Custom input'}
        </span>
      </div>

      {isSafeImageDataOrUrl(q.imageUrl) && (
        <div className="relative rounded-lg overflow-hidden border border-[#DCE7F7] bg-[#FFFFFF] p-2">
          <img
            src={q.imageUrl}
            alt={q.label || 'Question image'}
            className="max-h-44 rounded object-contain mx-auto"
          />
          <button
            type="button"
            onClick={() => onUpdate(q.id, { imageUrl: undefined })}
            aria-label="Remove question image"
            className="absolute top-2 right-2 p-1 rounded-full bg-white text-[#DC2626] shadow cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {q.type === 'section' && (
        <input
          value={q.description || ''}
          onChange={(e) => onUpdate(q.id, { description: e.target.value })}
          placeholder="Optional section subtitle"
          className={inputClass}
        />
      )}

      {q.type === 'short_answer' && (
        <div className="border-b border-dotted border-[#C7D7EE] pb-1.5 text-xs text-[#7D95B5]">
          Short answer text
        </div>
      )}
      {q.type === 'long_answer' && (
        <div className="border-b border-dotted border-[#C7D7EE] pb-3 text-xs text-[#7D95B5]">
          Long answer paragraph
        </div>
      )}

      {needsOptions && (
        <div className="space-y-2 pl-2">
          {(q.options || []).map((opt, oi) => (
            <div key={oi} className="flex items-center gap-2.5">
              <span className="text-xs font-mono text-[#7D95B5] w-4 text-center shrink-0">
                {q.type === 'multiple_choice'
                  ? '○'
                  : q.type === 'checkboxes'
                  ? '☐'
                  : `${oi + 1}.`}
              </span>
              <input
                value={opt}
                onChange={(e) => {
                  const nextOpts = [...(q.options || [])];
                  nextOpts[oi] = e.target.value;
                  onUpdate(q.id, { options: nextOpts });
                }}
                className={inputClass}
                placeholder={`Option ${oi + 1}`}
              />
              <button
                type="button"
                onClick={() =>
                  onUpdate(q.id, {
                    options: (q.options || []).filter((_, i) => i !== oi),
                  })
                }
                aria-label="Remove option"
                className="p-2 text-[#526F99] hover:text-[#DC2626] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onUpdate(q.id, {
                options: [...(q.options || []), ''],
              })
            }
            className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer pl-6"
          >
            + Add option
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E5EEFA]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(idx, -1)}
            aria-label="Move question up"
            className="p-1.5 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onMove(idx, 1)}
            aria-label="Move question down"
            className="p-1.5 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(idx)}
            aria-label="Duplicate question"
            className="p-1.5 text-[#526F99] hover:text-[#1D4ED8] cursor-pointer"
          >
            <Copy className="w-4 h-4" />
          </button>
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{q.imageUrl ? 'Replace Pic' : 'Add Pic'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => onUploadImage(q.id, e)}
              className="hidden"
            />
          </label>
        </div>
        <div className="flex items-center gap-4">
          {q.type !== 'section' && (
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#1E3A6B] cursor-pointer">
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
            onClick={() => onDelete(q.id)}
            aria-label="Delete question"
            className="p-1.5 text-[#526F99] hover:text-[#DC2626] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

export function TeacherForms({
  onOpenShareForm,
  onConvertProposal,
  onSendFormToAnnouncements,
}: {
  onOpenShareForm: (formId: string) => void;
  onConvertProposal?: (preset: {
    title: string;
    studentIds: string[];
    sourceFormId: string;
    sourceResponseId: string;
  }) => void;
  onSendFormToAnnouncements?: (preset: {
    formId: string;
    formTitle: string;
    formUrl: string;
    batchName: string;
  }) => void;
}) {
  const {
    forms,
    formResponses,
    assignments,
    students,
    batches,
    activeClass,
    account,
    saveForm,
    deleteForm,
    updateFormResponse,
    deleteFormResponse,
    pushToast,
  } = useCampus();

  const [subView, setSubView] = useState<'list' | 'builder' | 'assignment_builder' | 'responses'>('list');
  const [createPickerOpen, setCreatePickerOpen] = useState(false);
  const [formTypeFilter, setFormTypeFilter] = useState<'all' | 'assignment' | 'other'>('all');
  const [builderTab, setBuilderTab] = useState<'questions' | 'settings'>('questions');
  const [activeForm, setActiveForm] = useState<FormDefinition | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [responseSearch, setResponseSearch] = useState('');
  const [inspectRow, setInspectRow] = useState<FormResponse | null>(null);

  // Excel-like Inline Row Editing State
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<{
    respondentName: string;
    respondentEmail: string;
    answers: Record<string, string>;
  } | null>(null);
  const [activeCellInfo, setActiveCellInfo] = useState<{ ref: string; value: string } | null>(null);
  const [savingRow, setSavingRow] = useState(false);

  // Share Modal state after publish or link click
  const [shareModalForm, setShareModalForm] = useState<FormDefinition | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Blank Google Form Draft State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [batchName, setBatchName] = useState(activeClass?.name || 'All Batches');
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [restrictAssigned, setRestrictAssigned] = useState(false);
  const [isProjectProposalForm, setIsProjectProposalForm] = useState(false);
  const [closesAt, setClosesAt] = useState('');
  const [questions, setQuestions] = useState<FormQuestion[]>([]);

  const startOtherForm = () => {
    setCreatePickerOpen(false);
    setActiveForm(null);
    setBuilderTab('questions');
    setTitle('');
    setDescription('');
    setBannerUrl('');
    setBatchName(activeClass?.name || 'All Batches');
    setAllowMultiple(false);
    setRestrictAssigned(false);
    setIsProjectProposalForm(false);
    setClosesAt('');
    setQuestions([{ id: makeId('q'), type: 'short_answer', label: '', required: true }]);
    setSubView('builder');
  };

  const startAssignmentForm = () => {
    setCreatePickerOpen(false);
    setSubView('assignment_builder');
  };

  const editForm = (f: FormDefinition) => {
    setActiveForm(f);
    setBuilderTab('questions');
    setTitle(f.title);
    setDescription(f.description);
    setBannerUrl(f.bannerUrl || '');
    setBatchName(f.batchName);
    setAllowMultiple(f.allowMultipleResponses);
    setRestrictAssigned(f.restrictToAssigned);
    setIsProjectProposalForm(Boolean(f.isProjectProposalForm));
    setClosesAt(f.closesAt ? f.closesAt.slice(0, 16) : '');
    setQuestions(f.questions.length > 0 ? f.questions : [{ id: makeId('q'), type: 'short_answer', label: '', required: true }]);
    setSubView('builder');
  };

  const openResponsesSheet = (f: FormDefinition) => {
    setActiveForm(f);
    setResponseSearch('');
    setInspectRow(null);
    setEditingRowId(null);
    setEditingDraft(null);
    setActiveCellInfo(null);
    setSubView('responses');
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 900, 0.78);
      setBannerUrl(dataUrl);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not read header image.', 'error');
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
        pushToast(err instanceof Error ? err.message : 'Could not attach image.', 'error');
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
        scaleMax: type === 'linear_rating' ? 5 : undefined,
      },
    ]);
  }, []);

  const duplicateQuestion = useCallback((idx: number) => {
    setQuestions((prev) => {
      const src = prev[idx];
      if (!src) return prev;
      const copy: FormQuestion = {
        ...src,
        id: makeId('q'),
        options: src.options ? [...src.options] : undefined,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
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

  const handleSaveForm = async (status: FormDefinition['status']) => {
    if (!title.trim()) {
      pushToast('Please enter a form title.', 'error');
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
      pushToast('Add at least one field or question with a label.', 'error');
      return;
    }
    const emptyChoice = cleanQuestions.find(
      (q) =>
        (q.type === 'multiple_choice' || q.type === 'checkboxes' || q.type === 'dropdown') &&
        (!q.options || q.options.length === 0)
    );
    if (emptyChoice) {
      pushToast(`Add at least one option for "${emptyChoice.label}".`, 'error');
      return;
    }

    setSaving(true);
    try {
      const formObj: FormDefinition = {
        id: activeForm?.id || makeId('form'),
        title: title.trim().slice(0, 175),
        description: description.trim().slice(0, 1450),
        ...(bannerUrl ? { bannerUrl } : {}),
        status,
        batchName,
        allowMultipleResponses: allowMultiple,
        restrictToAssigned: restrictAssigned,
        isProjectProposalForm,
        ...(activeForm?.linkedAssignmentId ? { linkedAssignmentId: activeForm.linkedAssignmentId } : {}),
        ...(activeForm?.opensAt ? { opensAt: activeForm.opensAt } : {}),
        ...(closesAt ? { closesAt: new Date(closesAt).toISOString() } : {}),
        questions: cleanQuestions,
        createdAt: activeForm?.createdAt || new Date().toISOString(),
        createdBy: account?.uid || 'teacher_root',
      };
      await saveForm(formObj);
      setActiveForm(formObj);
      if (status === 'published') {
        setShareModalForm(formObj);
      }
      setSubView('list');
    } catch {
      pushToast('Failed to save form. Check connection and try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const getShareUrl = (formId: string) => getUniqueFormUrl(formId);

  const responseCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of formResponses) {
      counts.set(r.formId, (counts.get(r.formId) || 0) + 1);
    }
    return counts;
  }, [formResponses]);

  const copyShareUrl = async (formId: string) => {
    const url = getShareUrl(formId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(formId);
      setTimeout(() => setCopiedId((prev) => (prev === formId ? null : prev)), 2200);
      pushToast('Shareable form link copied.');
    } catch {
      pushToast(url, 'info');
    }
  };

  const isAssignmentForm = (f: FormDefinition) =>
    Boolean(f.isProjectProposalForm || f.linkedAssignmentId);

  const classScopedForms = useMemo(() => {
    return [...forms]
      .filter((f) => matchesClassScope({ batchName: f.batchName }, activeClass))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [forms, activeClass]);

  const formTypeCounts = useMemo(() => {
    let assignment = 0;
    let other = 0;
    for (const f of classScopedForms) {
      if (isAssignmentForm(f)) assignment += 1;
      else other += 1;
    }
    return { all: classScopedForms.length, assignment, other };
  }, [classScopedForms]);

  const filteredForms = useMemo(() => {
    const byType = classScopedForms.filter((f) => {
      if (formTypeFilter === 'assignment') return isAssignmentForm(f);
      if (formTypeFilter === 'other') return !isAssignmentForm(f);
      return true;
    });
    if (!listSearch.trim()) return byType;
    const q = listSearch.toLowerCase();
    return byType.filter((f) => `${f.title} ${f.description} ${f.batchName}`.toLowerCase().includes(q));
  }, [classScopedForms, formTypeFilter, listSearch]);

  const activeResponses = useMemo(() => {
    if (!activeForm) return [];
    const perForm = formResponses
      .filter((r) => r.formId === activeForm.id)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    if (!responseSearch.trim()) return perForm;
    const q = responseSearch.toLowerCase();
    return perForm.filter((r) => {
      const answerBlob = Object.values(r.answers)
        .map((v) => (Array.isArray(v) ? v.join(' ') : String(v)))
        .join(' ');
      return `${r.respondentName} ${r.respondentEmail} ${r.studentId || ''} ${answerBlob}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeForm, formResponses, responseSearch]);

  const exportResponsesCsv = () => {
    if (!activeForm) return;
    const qs = activeForm.questions.filter((q) => q.type !== 'section');
    const headers = ['Row', 'Submitted At', 'Respondent Name', 'Email', ...qs.map((q) => q.label)];
    const rows = activeResponses.map((r, idx) => [
      idx + 1,
      formatDateTime(r.submittedAt),
      r.respondentName,
      r.respondentEmail,
      ...qs.map((q) => {
        const val = r.answers[q.id];
        return Array.isArray(val) ? val.join('; ') : String(val ?? '');
      }),
    ]);
    downloadCsv(`${activeForm.id}-sheet.csv`, headers, rows);
    pushToast('Exported form response sheet CSV.');
  };

  // ==================== 0. ASSIGNMENT FORM BUILDER (SHIFTED FROM ASSIGNMENTS PAGE) ====================
  if (subView === 'assignment_builder') {
    return (
      <FormAssignmentBuilder
        onCancel={() => setSubView('list')}
        onPublished={() => setSubView('list')}
        onOpenShareForm={onOpenShareForm}
        onSendFormToAnnouncements={onSendFormToAnnouncements}
      />
    );
  }

  // ==================== 1. GOOGLE FORMS CUSTOM BUILDER (OTHER FORM) ====================
  if (subView === 'builder') {
    const activeFormResponseCount = activeForm ? responseCountMap.get(activeForm.id) || 0 : 0;

    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        {/* Builder Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setSubView('list')} className={btnSecondaryClass}>
              <ArrowLeft className="w-4 h-4" />
              All Forms
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A] truncate">
                {title.trim() || 'Untitled Custom Form'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeForm && (
              <button
                type="button"
                onClick={() => openResponsesSheet(activeForm)}
                className={btnSecondaryClass}
              >
                <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
                Sheet ({activeFormResponseCount})
              </button>
            )}
            {activeForm && (
              <button type="button" onClick={() => onOpenShareForm(activeForm.id)} className={btnSecondaryClass}>
                <Eye className="w-4 h-4" />
                Preview
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveForm('draft')}
              className={btnSecondaryClass}
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveForm('published')}
              className={btnEmeraldClass}
            >
              <Link2 className="w-4 h-4" />
              {saving ? 'Publishing…' : 'Publish & Share Link'}
            </button>
          </div>
        </div>

        {/* Questions / Settings Sub-tabs */}
        <div className="flex items-center gap-6 border-b border-[#DCE7F7] px-1">
          <button
            type="button"
            onClick={() => setBuilderTab('questions')}
            className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              builderTab === 'questions'
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-[#526F99] hover:text-[#0F274A]'
            }`}
          >
            Questions ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setBuilderTab('settings')}
            className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              builderTab === 'settings'
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-[#526F99] hover:text-[#0F274A]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Form Settings
          </button>
        </div>

        {builderTab === 'settings' ? (
          <div className="bg-white border border-[#DCE7F7] rounded-xl p-6 space-y-5 shadow-xs">
            <h3 className="font-display text-base font-bold text-[#0F274A]">
              Access, Audience &amp; Response Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="fb-batch" className={labelClass}>Target Audience Batch</label>
                <select id="fb-batch" value={batchName} onChange={(e) => setBatchName(e.target.value)} className={inputClass}>
                  <option value="All Batches">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fb-close" className={labelClass}>Closing Date &amp; Time (Optional)</label>
                <input id="fb-close" type="datetime-local" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E5EEFA] text-sm text-[#0F274A]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowMultiple}
                  onChange={(e) => setAllowMultiple(e.target.checked)}
                  className="accent-[#1D4ED8] w-4 h-4"
                />
                <span>Allow students to submit multiple responses</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restrictAssigned}
                  onChange={(e) => setRestrictAssigned(e.target.checked)}
                  className="accent-[#1D4ED8] w-4 h-4"
                />
                <span>Restrict access to assigned cohort students</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isProjectProposalForm}
                  onChange={(e) => setIsProjectProposalForm(e.target.checked)}
                  className="accent-[#1D4ED8] w-4 h-4"
                />
                <span>Allow converting responses into student assignment tasks</span>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Form Title Card */}
            <div className="bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
              <div className="h-2 bg-[#1D4ED8]" />
              {isSafeImageDataOrUrl(bannerUrl) && (
                <div className="relative border-b border-[#E5EEFA]">
                  <img src={bannerUrl} alt="Form header banner" className="w-full max-h-52 object-cover" />
                  <button
                    type="button"
                    onClick={() => setBannerUrl('')}
                    aria-label="Remove header image"
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/95 text-[#DC2626] shadow cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              <div className="p-6 space-y-3">
                <input
                  id="fb-title"
                  aria-label="Form title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-xl sm:text-2xl font-display font-bold text-[#0F274A] bg-transparent border-b border-transparent hover:border-[#DCE7F7] focus:border-[#1D4ED8] pb-1.5 focus:outline-none transition-colors"
                  placeholder="Untitled Form *"
                />
                <textarea
                  id="fb-desc"
                  aria-label="Form description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-sm text-[#476285] bg-transparent border-b border-transparent hover:border-[#DCE7F7] focus:border-[#1D4ED8] py-1 focus:outline-none resize-none transition-colors"
                  placeholder="Form description — write instructions or details for respondents"
                />
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F5FC]">
                  <label className={`${btnSecondaryClass} cursor-pointer text-xs`}>
                    <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>{bannerUrl ? 'Change Header Picture' : 'Add Header Picture'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleBannerUpload} className="hidden" />
                  </label>
                  <span className="text-[11px] font-mono text-[#526F99]">
                    Audience: {batchName}
                  </span>
                </div>
              </div>
            </div>

            {/* Question Cards (Memoized for instant typing speed) */}
            <div className="space-y-3">
              {questions.map((q, idx) => (
                <QuestionCardEditor
                  key={q.id}
                  q={q}
                  idx={idx}
                  onUpdate={updateQuestion}
                  onMove={moveQuestion}
                  onDuplicate={duplicateQuestion}
                  onDelete={removeQuestion}
                  onUploadImage={handleQuestionImageUpload}
                />
              ))}
            </div>

            {/* Bottom Add Field Bar */}
            <div className="bg-white border border-dashed border-[#C7D7EE] rounded-xl p-3.5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => addQuestion('short_answer')} className={btnEmeraldClass}>
                <Plus className="w-4 h-4" /> Add Text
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
                + Paragraph
              </button>
              <button type="button" onClick={() => addQuestion('multiple_choice')} className={btnSecondaryClass}>
                + Multiple Choice
              </button>
              <button type="button" onClick={() => addQuestion('dropdown')} className={btnSecondaryClass}>
                + Dropdown
              </button>
              <button type="button" onClick={() => addQuestion('url')} className={btnSecondaryClass}>
                + URL Link
              </button>
              <button type="button" onClick={() => addQuestion('linear_rating')} className={btnSecondaryClass}>
                + Rating (1–5)
              </button>
              <button type="button" onClick={() => addQuestion('section')} className={btnSecondaryClass}>
                + Section
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== 2. ISOLATED EXCEL-STYLE RESPONSE SHEET (NO HORIZONTAL SCROLLBAR) ====================
  if (subView === 'responses' && activeForm) {
    const qs = activeForm.questions.filter((q) => q.type !== 'section');
    const colHeaders = ['Submitted', 'Respondent Name', 'Email', ...qs.map((q) => q.label)];

    const beginEditRow = (r: FormResponse, rowIndex: number) => {
      const initialAnswers: Record<string, string> = {};
      for (const q of qs) {
        const val = r.answers[q.id];
        initialAnswers[q.id] = Array.isArray(val) ? val.join(', ') : String(val ?? '');
      }
      setEditingRowId(r.id);
      setEditingDraft({
        respondentName: r.respondentName,
        respondentEmail: r.respondentEmail,
        answers: initialAnswers,
      });
      setActiveCellInfo({ ref: `B${rowIndex + 1}`, value: r.respondentName });
    };

    const cancelEditRow = () => {
      setEditingRowId(null);
      setEditingDraft(null);
    };

    const saveEditedRow = async (r: FormResponse) => {
      if (!editingDraft) return;
      const nextName = editingDraft.respondentName.trim();
      const nextEmail = editingDraft.respondentEmail.trim();
      if (!nextName) {
        pushToast('Respondent name cannot be empty.', 'error');
        return;
      }
      if (!nextEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        pushToast('Please enter a valid respondent email address.', 'error');
        return;
      }

      const nextAnswers: Record<string, string | string[] | number> = { ...r.answers };
      for (const q of qs) {
        const raw = (editingDraft.answers[q.id] ?? '').trim();
        const candidate: string | string[] =
          q.type === 'checkboxes'
            ? raw
              ? raw.split(',').map((s) => s.trim()).filter(Boolean)
              : []
            : raw;
        const check = validateFormAnswerByType({ ...q, required: false }, candidate);
        if (!check.valid) {
          pushToast(check.error || `Invalid value for "${q.label}".`, 'error');
          return;
        }
        nextAnswers[q.id] = check.normalized ?? (q.type === 'checkboxes' ? [] : '');
      }

      setSavingRow(true);
      try {
        await updateFormResponse(r.id, {
          respondentName: nextName,
          respondentEmail: nextEmail,
          answers: nextAnswers,
        });
        setEditingRowId(null);
        setEditingDraft(null);
      } finally {
        setSavingRow(false);
      }
    };

    const extractProposalTitle = (resp: FormResponse): string => {
      const projectQ = activeForm.questions.find(
        (q) =>
          q.type !== 'section' &&
          /project|title|idea|topic|assignment|name/i.test(q.label) &&
          !/your name|full name|student name|roll/i.test(q.label)
      );
      const val = projectQ ? resp.answers[projectQ.id] : undefined;
      if (typeof val === 'string' && val.trim().length > 1) return val.trim();
      return `${resp.respondentName}'s Task`;
    };

    const findStudentForResponse = (resp: FormResponse) =>
      students.find(
        (s) =>
          (resp.studentId && s.studentId.toLowerCase() === resp.studentId.toLowerCase()) ||
          s.email.toLowerCase() === resp.respondentEmail.toLowerCase() ||
          s.fullName.toLowerCase() === resp.respondentName.toLowerCase()
      );

    return (
      <div className="space-y-4">
        {/* Clean Response Sheet Header */}
        <div className="bg-white border border-[#DCE7F7] rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-start sm:items-center gap-3 min-w-0">
              <button type="button" onClick={() => setSubView('list')} className={btnSecondaryClass}>
                <ArrowLeft className="w-4 h-4" />
                All Forms
              </button>
              <div className="w-9 h-9 rounded-lg bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A] break-words">
                    {activeForm.title} — Response Sheet
                  </h2>
                  <StatusBadge status={activeForm.status} />
                </div>
                <p className="text-xs text-[#526F99] font-mono tabular-nums mt-0.5">
                  {activeResponses.length} row{activeResponses.length === 1 ? '' : 's'} × {colHeaders.length} column{colHeaders.length === 1 ? '' : 's'} · Isolated to this form
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={responseSearch}
                  onChange={(e) => setResponseSearch(e.target.value)}
                  placeholder="Filter rows…"
                  className={`${inputClass} pl-8 w-full sm:w-44`}
                />
              </div>
              <button type="button" onClick={() => void copyShareUrl(activeForm.id)} className={btnSecondaryClass}>
                {copiedId === activeForm.id ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                <span>Copy Form URL</span>
              </button>
              <button type="button" onClick={() => editForm(activeForm)} className={btnSecondaryClass}>
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Questions</span>
              </button>
              <button type="button" onClick={exportResponsesCsv} className={btnEmeraldClass}>
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Excel-style Formula / Instruction Bar */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#DCE7F7] text-xs">
            <span className="font-mono font-bold text-[#1D4ED8] bg-white border border-[#C7D7EE] px-2 py-0.5 rounded shrink-0">
              {activeCellInfo?.ref || 'fx'}
            </span>
            <span className="text-[#476285] truncate">
              {editingRowId
                ? `Editing row inline — adjust any cell below and click Save Row.`
                : activeCellInfo?.value
                ? activeCellInfo.value
                : 'Click any student row to edit responses directly like an Excel spreadsheet.'}
            </span>
          </div>
        </div>

        {/* Desktop Spreadsheet Grid — Zero Horizontal Scrollbar (`table-fixed` + text wrap) */}
        <div className="hidden md:block bg-white border border-[#C7D7EE] rounded-xl overflow-hidden shadow-xs">
          <table className="w-full table-fixed text-left border-collapse">
            <thead>
              <tr className="bg-[#EEF4FD] border-b border-[#C7D7EE] text-[10px] font-mono text-[#526F99]">
                <th className="w-10 py-1.5 px-1 text-center border-r border-[#D5E1F2] bg-[#E5EEFA]">#</th>
                {colHeaders.map((_, colIdx) => (
                  <th
                    key={colIdx}
                    className="py-1 px-2 text-center font-semibold border-r border-[#D5E1F2]"
                  >
                    {columnLetter(colIdx)}
                  </th>
                ))}
                <th className="w-28 py-1 px-2 text-center font-semibold">
                  {columnLetter(colHeaders.length)}
                </th>
              </tr>

              <tr className="bg-[#FFFFFF] border-b-2 border-[#C7D7EE] text-[11px] font-semibold text-[#0F274A]">
                <th className="py-2.5 px-1 text-center border-r border-[#D5E1F2] bg-[#F1F6FE] font-mono text-[#526F99]">
                  Row
                </th>
                {colHeaders.map((label, idx) => (
                  <th
                    key={idx}
                    className="py-2.5 px-2.5 border-r border-[#D5E1F2] whitespace-normal break-words align-top leading-snug"
                  >
                    {label}
                  </th>
                ))}
                <th className="py-2.5 px-2.5 text-right align-top">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#D5E1F2] text-xs">
              {activeResponses.map((r, rowIdx) => {
                const isEditing = editingRowId === r.id && editingDraft !== null;
                const assigned = assignments.some((a) => a.sourceResponseId === r.id);
                const matchedStudent = findStudentForResponse(r);

                return (
                  <tr
                    key={r.id}
                    onClick={() => {
                      if (!isEditing) beginEditRow(r, rowIdx);
                    }}
                    className={`transition-colors ${
                      isEditing
                        ? 'bg-[#EFF6FF]/90 ring-1 ring-inset ring-[#2563EB]'
                        : 'hover:bg-[#EFF6FF]/60 cursor-pointer'
                    }`}
                  >
                    <td className="py-2.5 px-1 text-center font-mono text-[11px] text-[#526F99] bg-[#FFFFFF] border-r border-[#D5E1F2] tabular-nums align-top">
                      {rowIdx + 1}
                    </td>

                    <td className="py-2.5 px-2.5 border-r border-[#E5EEFA] font-mono text-[11px] text-[#526F99] whitespace-normal break-words align-top">
                      {formatShortDate(r.submittedAt)}
                    </td>

                    <td
                      className="py-2 px-2 border-r border-[#E5EEFA] font-semibold text-[#0F274A] whitespace-normal break-words align-top"
                      onClick={(e) => {
                        if (isEditing) e.stopPropagation();
                      }}
                    >
                      {isEditing ? (
                        <input
                          aria-label="Edit respondent name"
                          value={editingDraft.respondentName}
                          onFocus={() =>
                            setActiveCellInfo({
                              ref: `B${rowIdx + 1}`,
                              value: editingDraft.respondentName,
                            })
                          }
                          onChange={(e) =>
                            setEditingDraft({ ...editingDraft, respondentName: e.target.value })
                          }
                          className="w-full px-2 py-1 text-xs rounded border border-[#2563EB] bg-white text-[#0F274A] focus:outline-none"
                        />
                      ) : (
                        <span>{r.respondentName}</span>
                      )}
                    </td>

                    <td
                      className="py-2 px-2 border-r border-[#E5EEFA] text-[#476285] whitespace-normal break-all align-top"
                      onClick={(e) => {
                        if (isEditing) e.stopPropagation();
                      }}
                    >
                      {isEditing ? (
                        <input
                          aria-label="Edit respondent email"
                          value={editingDraft.respondentEmail}
                          onFocus={() =>
                            setActiveCellInfo({
                              ref: `C${rowIdx + 1}`,
                              value: editingDraft.respondentEmail,
                            })
                          }
                          onChange={(e) =>
                            setEditingDraft({ ...editingDraft, respondentEmail: e.target.value })
                          }
                          className="w-full px-2 py-1 text-xs rounded border border-[#2563EB] bg-white text-[#0F274A] focus:outline-none"
                        />
                      ) : (
                        <span>{r.respondentEmail}</span>
                      )}
                    </td>

                    {qs.map((q, qIdx) => {
                      const rawVal = r.answers[q.id];
                      const displayVal = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal ?? '');
                      const cellRef = `${columnLetter(qIdx + 3)}${rowIdx + 1}`;
                      return (
                        <td
                          key={q.id}
                          className="py-2 px-2 border-r border-[#E5EEFA] text-[#1E3A6B] whitespace-normal break-words align-top"
                          onClick={(e) => {
                            if (isEditing) e.stopPropagation();
                          }}
                        >
                          {isEditing ? (
                            q.type === 'multiple_choice' || q.type === 'dropdown' ? (
                              <select
                                aria-label={`Edit ${q.label}`}
                                value={editingDraft.answers[q.id] ?? ''}
                                onFocus={() =>
                                  setActiveCellInfo({
                                    ref: cellRef,
                                    value: editingDraft.answers[q.id] ?? '',
                                  })
                                }
                                onChange={(e) =>
                                  setEditingDraft({
                                    ...editingDraft,
                                    answers: { ...editingDraft.answers, [q.id]: e.target.value },
                                  })
                                }
                                className="w-full px-2 py-1 text-xs rounded border border-[#2563EB] bg-white text-[#0F274A] focus:outline-none"
                              >
                                <option value="">—</option>
                                {(q.options || []).map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : q.type === 'long_answer' ? (
                              <textarea
                                rows={2}
                                aria-label={`Edit ${q.label}`}
                                value={editingDraft.answers[q.id] ?? ''}
                                onFocus={() =>
                                  setActiveCellInfo({
                                    ref: cellRef,
                                    value: editingDraft.answers[q.id] ?? '',
                                  })
                                }
                                onChange={(e) =>
                                  setEditingDraft({
                                    ...editingDraft,
                                    answers: { ...editingDraft.answers, [q.id]: e.target.value },
                                  })
                                }
                                className="w-full px-2 py-1 text-xs rounded border border-[#2563EB] bg-white text-[#0F274A] focus:outline-none resize-y"
                              />
                            ) : (
                              <input
                                type={
                                  q.type === 'number' || q.type === 'linear_rating'
                                    ? 'number'
                                    : q.type === 'email'
                                    ? 'email'
                                    : q.type === 'phone'
                                    ? 'tel'
                                    : q.type === 'date'
                                    ? 'date'
                                    : q.type === 'url' || q.type === 'file_upload'
                                    ? 'url'
                                    : 'text'
                                }
                                inputMode={q.type === 'number' || q.type === 'linear_rating' ? 'decimal' : undefined}
                                aria-label={`Edit ${q.label}`}
                                value={editingDraft.answers[q.id] ?? ''}
                                onFocus={() =>
                                  setActiveCellInfo({
                                    ref: cellRef,
                                    value: editingDraft.answers[q.id] ?? '',
                                  })
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (
                                    (q.type === 'number' || q.type === 'linear_rating') &&
                                    raw !== '' &&
                                    raw !== '-' &&
                                    !/^-?\d*\.?\d*$/.test(raw)
                                  ) {
                                    return;
                                  }
                                  setEditingDraft({
                                    ...editingDraft,
                                    answers: { ...editingDraft.answers, [q.id]: raw },
                                  });
                                }}
                                className="w-full px-2 py-1 text-xs rounded border border-[#2563EB] bg-white text-[#0F274A] focus:outline-none"
                              />
                            )
                          ) : displayVal && isSafeExternalUrl(displayVal) ? (
                            <a
                              href={displayVal}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline break-all"
                            >
                              <span>{displayVal}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            displayVal || '—'
                          )}
                        </td>
                      );
                    })}

                    <td
                      className="py-2 px-2 text-right align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={savingRow}
                            onClick={() => void saveEditedRow(r)}
                            aria-label="Save row"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#1D4ED8] text-white rounded hover:bg-[#1E40AF] cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditRow}
                            aria-label="Cancel row edit"
                            className="p-1 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          {onConvertProposal && activeForm.isProjectProposalForm && !assigned && (
                            <button
                              type="button"
                              onClick={() =>
                                onConvertProposal({
                                  title: extractProposalTitle(r),
                                  studentIds: matchedStudent ? [matchedStudent.id] : [],
                                  sourceFormId: activeForm.id,
                                  sourceResponseId: r.id,
                                })
                              }
                              title="Assign as Task"
                              className="p-1 text-[#1D4ED8] hover:bg-[#DBEAFE] rounded cursor-pointer"
                            >
                              <FolderPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => beginEditRow(r, rowIdx)}
                            aria-label={`Edit row ${rowIdx + 1}`}
                            title="Edit Row"
                            className="p-1 text-[#526F99] hover:text-[#1D4ED8] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectRow(r)}
                            aria-label={`Inspect row ${rowIdx + 1}`}
                            title="View Details"
                            className="p-1 text-[#526F99] hover:text-[#1D4ED8] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteFormResponse(r.id)}
                            aria-label={`Delete response from ${r.respondentName}`}
                            title="Delete Row"
                            className="p-1 text-[#526F99] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {activeResponses.length === 0 && (
                <tr>
                  <td colSpan={colHeaders.length + 2} className="py-12 text-center text-sm text-[#526F99]">
                    No rows in this sheet yet. Share the form URL so students submit directly into this table.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Spreadsheet Cards (Zero Horizontal Scroll) */}
        <div className="md:hidden space-y-3">
          {activeResponses.length === 0 ? (
            <div className="bg-white border border-[#DCE7F7] rounded-xl p-8 text-center text-sm text-[#526F99]">
              No rows in this sheet yet. Share the form URL so students submit directly into this table.
            </div>
          ) : (
            activeResponses.map((r, rowIdx) => {
              const isEditing = editingRowId === r.id && editingDraft !== null;
              return (
                <div
                  key={r.id}
                  onClick={() => {
                    if (!isEditing) beginEditRow(r, rowIdx);
                  }}
                  className={`bg-white border rounded-xl p-4 space-y-3 shadow-xs ${
                    isEditing ? 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]' : 'border-[#DCE7F7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E5EEFA]">
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10.5px] text-[#526F99]">
                        Row #{rowIdx + 1} · {formatShortDate(r.submittedAt)}
                      </div>
                      {isEditing ? (
                        <div className="space-y-2 mt-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            value={editingDraft.respondentName}
                            onChange={(e) =>
                              setEditingDraft({ ...editingDraft, respondentName: e.target.value })
                            }
                            className={inputClass}
                            placeholder="Respondent Name"
                          />
                          <input
                            value={editingDraft.respondentEmail}
                            onChange={(e) =>
                              setEditingDraft({ ...editingDraft, respondentEmail: e.target.value })
                            }
                            className={inputClass}
                            placeholder="Email"
                          />
                        </div>
                      ) : (
                        <>
                          <div className="font-semibold text-sm text-[#0F274A] mt-0.5">{r.respondentName}</div>
                          <div className="text-xs text-[#526F99] break-all">{r.respondentEmail}</div>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            disabled={savingRow}
                            onClick={() => void saveEditedRow(r)}
                            className="px-2.5 py-1 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditRow}
                            className="p-1 text-[#526F99]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => beginEditRow(r, rowIdx)}
                            aria-label={`Edit row ${rowIdx + 1}`}
                            className="p-1.5 text-[#1D4ED8] bg-[#EFF6FF] rounded-lg"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteFormResponse(r.id)}
                            aria-label={`Delete row ${rowIdx + 1}`}
                            className="p-1.5 text-[#DC2626] bg-[#FEF2F2] rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    {qs.map((q) => {
                      const rawVal = r.answers[q.id];
                      const displayVal = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal ?? '');
                      return (
                        <div key={q.id} onClick={(e) => { if (isEditing) e.stopPropagation(); }}>
                          <div className="font-semibold text-[#526F99] text-[11px]">{q.label}</div>
                          {isEditing ? (
                            q.type === 'multiple_choice' || q.type === 'dropdown' ? (
                              <select
                                value={editingDraft.answers[q.id] ?? ''}
                                onChange={(e) =>
                                  setEditingDraft({
                                    ...editingDraft,
                                    answers: { ...editingDraft.answers, [q.id]: e.target.value },
                                  })
                                }
                                className={`${inputClass} mt-1`}
                              >
                                <option value="">Choose option</option>
                                {(q.options || []).map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : q.type === 'long_answer' ? (
                              <textarea
                                rows={3}
                                value={editingDraft.answers[q.id] ?? ''}
                                onChange={(e) =>
                                  setEditingDraft({
                                    ...editingDraft,
                                    answers: { ...editingDraft.answers, [q.id]: e.target.value },
                                  })
                                }
                                className={`${inputClass} mt-1`}
                              />
                            ) : (
                              <input
                                type={
                                  q.type === 'number' || q.type === 'linear_rating'
                                    ? 'number'
                                    : q.type === 'email'
                                    ? 'email'
                                    : q.type === 'phone'
                                    ? 'tel'
                                    : q.type === 'date'
                                    ? 'date'
                                    : q.type === 'url' || q.type === 'file_upload'
                                    ? 'url'
                                    : 'text'
                                }
                                inputMode={q.type === 'number' || q.type === 'linear_rating' ? 'decimal' : undefined}
                                value={editingDraft.answers[q.id] ?? ''}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (
                                    (q.type === 'number' || q.type === 'linear_rating') &&
                                    raw !== '' &&
                                    raw !== '-' &&
                                    !/^-?\d*\.?\d*$/.test(raw)
                                  ) {
                                    return;
                                  }
                                  setEditingDraft({
                                    ...editingDraft,
                                    answers: { ...editingDraft.answers, [q.id]: raw },
                                  });
                                }}
                                className={`${inputClass} mt-1`}
                              />
                            )
                          ) : (
                            <div className="text-[#0F274A] break-words mt-0.5">{displayVal || '—'}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Inspect Single Row Drawer */}
        <SlideDrawer
          open={Boolean(inspectRow)}
          onClose={() => setInspectRow(null)}
          title={inspectRow?.respondentName || 'Response Details'}
          subtitle={inspectRow ? `${inspectRow.respondentEmail} · ${formatDateTime(inspectRow.submittedAt)}` : ''}
        >
          {inspectRow && (
            <div className="space-y-4">
              {qs.map((q) => {
                const rawVal = inspectRow.answers[q.id];
                const displayVal = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal ?? '—');
                return (
                  <div key={q.id} className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7]">
                    <div className="text-[11px] font-semibold text-[#526F99]">{q.label}</div>
                    <div className="mt-1 text-sm text-[#0F274A] break-words">
                      {displayVal !== '—' && isSafeExternalUrl(displayVal) ? (
                        <a
                          href={displayVal}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
                        >
                          {displayVal} <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        displayVal
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="pt-4 border-t border-[#E5EEFA] flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const idx = Math.max(0, activeResponses.findIndex((item) => item.id === inspectRow.id));
                    beginEditRow(inspectRow, idx);
                    setInspectRow(null);
                  }}
                  className={btnEmeraldClass}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit This Response
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const idToDelete = inspectRow.id;
                    setInspectRow(null);
                    void deleteFormResponse(idToDelete);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          )}
        </SlideDrawer>
      </div>
    );
  }

  // ==================== 3. FORMS DIRECTORY ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
              Forms &amp; Response Sheets
            </h2>
            {activeClass && (
              <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                {activeClass.name}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search forms…"
              className={`${inputClass} pl-8 w-full sm:w-48`}
            />
          </div>
          <button
            type="button"
            onClick={() => setCreatePickerOpen(true)}
            className={btnEmeraldClass}
          >
            <Plus className="w-4 h-4" />
            Create Form
          </button>
        </div>
      </div>

      {/* Form Type Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-[#E5EEFA] text-xs font-semibold">
        {([
          { id: 'all', label: `All Forms (${formTypeCounts.all})` },
          { id: 'assignment', label: `Assignment Forms (${formTypeCounts.assignment})` },
          { id: 'other', label: `Other Forms (${formTypeCounts.other})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFormTypeFilter(t.id)}
            className={`px-3.5 py-2.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              formTypeFilter === t.id
                ? 'border-[#1D4ED8] text-[#1D4ED8] font-bold'
                : 'border-transparent text-[#526F99] hover:text-[#0F274A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filteredForms.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title={forms.length === 0 ? 'No forms created yet' : 'No matching forms'}
          description="Click 'Create Form' to choose between an Assignment Form or an Other Form."
          actionLabel="Create Form"
          onAction={() => setCreatePickerOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredForms.map((f) => {
            const count = responseCountMap.get(f.id) || 0;
            const fieldCount = f.questions.filter((q) => q.type !== 'section').length;
            const asgnType = isAssignmentForm(f);
            return (
              <div
                key={f.id}
                className="flex flex-col justify-between bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs hover:border-[#2563EB]/60 transition-colors"
              >
                <div className={`h-1.5 ${asgnType ? 'bg-[#4338CA]' : 'bg-[#1D4ED8]'}`} />
                {isSafeImageDataOrUrl(f.bannerUrl) && (
                  <img
                    src={f.bannerUrl}
                    alt={f.title}
                    className="w-full h-28 object-cover border-b border-[#E5EEFA]"
                  />
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={f.status} />
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold border ${
                            asgnType
                              ? 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]'
                              : 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]'
                          }`}
                        >
                          {asgnType ? 'Assignment Form' : 'Other Form'}
                        </span>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#1D4ED8] shrink-0">
                        {count} row{count === 1 ? '' : 's'}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-[15px] font-bold text-[#0F274A]">
                      {f.title}
                    </h3>
                    <p className="mt-1 text-[11px] font-mono text-[#526F99]">
                      {f.batchName} · {fieldCount} field{fieldCount === 1 ? '' : 's'} · {formatShortDate(f.createdAt)}
                    </p>
                    {f.description && (
                      <p className="mt-2 text-xs text-[#476285] line-clamp-2">
                        {f.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#E5EEFA] space-y-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openResponsesSheet(f)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer transition-colors"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Open Sheet ({count})
                      </button>
                      <button
                        type="button"
                        onClick={() => editForm(f)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F274A] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg cursor-pointer transition-colors"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526F99]">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void copyShareUrl(f.id)}
                          className="inline-flex items-center gap-1 hover:text-[#1D4ED8] cursor-pointer"
                        >
                          {copiedId === f.id ? (
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === f.id ? 'Copied' : 'Copy link'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenShareForm(f.id)}
                          className="inline-flex items-center gap-1 hover:text-[#1D4ED8] cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open
                        </button>
                        {onSendFormToAnnouncements && (
                          <button
                            type="button"
                            onClick={() =>
                              onSendFormToAnnouncements({
                                formId: f.id,
                                formTitle: f.title,
                                formUrl: getShareUrl(f.id),
                                batchName: f.batchName,
                              })
                            }
                            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            <Megaphone className="w-3.5 h-3.5" />
                            Announce
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteForm(f.id)}
                        aria-label={`Delete ${f.title}`}
                        className="hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Shareable URL Modal After Publishing */}
      <Modal
        open={Boolean(shareModalForm)}
        onClose={() => setShareModalForm(null)}
        title="Form Published & Share Link Ready"
        subtitle={`Share this URL with ${shareModalForm?.batchName || 'your'} students. Responses appear immediately inside this form’s Response Sheet.`}
        maxWidth="max-w-lg"
      >
        {shareModalForm && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
              <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F274A] truncate">
                  {shareModalForm.title}
                </div>
                <div className="text-xs text-[#526F99]">
                  Published for {shareModalForm.batchName}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FFFFFF] border border-[#C7D7EE] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <input
                type="text"
                readOnly
                aria-label="Published form URL"
                value={getShareUrl(shareModalForm.id)}
                className="flex-1 bg-transparent font-mono text-xs text-[#0F274A] focus:outline-none truncate"
              />
              <button
                type="button"
                onClick={() => void copyShareUrl(shareModalForm.id)}
                className={btnEmeraldClass}
              >
                {copiedId === shareModalForm.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === shareModalForm.id ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#E5EEFA]">
              {onSendFormToAnnouncements && (
                <button
                  type="button"
                  onClick={() => {
                    const f = shareModalForm;
                    setShareModalForm(null);
                    onSendFormToAnnouncements({
                      formId: f.id,
                      formTitle: f.title,
                      formUrl: getShareUrl(f.id),
                      batchName: f.batchName,
                    });
                  }}
                  className={btnSecondaryClass}
                >
                  <Megaphone className="w-4 h-4 text-[#1D4ED8]" />
                  Send to Announcements
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const f = shareModalForm;
                  setShareModalForm(null);
                  openResponsesSheet(f);
                }}
                className={btnSecondaryClass}
              >
                <FileSpreadsheet className="w-4 h-4" />
                Open Response Sheet
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = shareModalForm.id;
                  setShareModalForm(null);
                  onOpenShareForm(id);
                }}
                className={btnEmeraldClass}
              >
                <ExternalLink className="w-4 h-4" />
                Open Public Form
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 2-Option Form Type Selector Modal */}
      <Modal
        open={createPickerOpen}
        onClose={() => setCreatePickerOpen(false)}
        title="Choose Form Type"
        subtitle="Select whether you want to create a general-purpose form or an assignment form linked with student deadlines."
        maxWidth="max-w-2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <button
            type="button"
            onClick={startOtherForm}
            className="group text-left p-5 rounded-2xl bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] hover:border-[#1D4ED8] transition-all cursor-pointer flex flex-col gap-3 shadow-xs"
          >
            <div className="w-11 h-11 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center group-hover:bg-[#1D4ED8] group-hover:text-white transition-colors">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">
                Other Form
              </h3>
              <p className="mt-1 text-xs text-[#476285] leading-relaxed">
                General-purpose form for surveys, feedback, registrations, attendance check-ins, or inquiries. Includes an isolated Excel-style response sheet.
              </p>
            </div>
            <span className="mt-auto text-xs font-semibold text-[#1D4ED8]">
              Create Other Form →
            </span>
          </button>

          <button
            type="button"
            onClick={startAssignmentForm}
            className="group text-left p-5 rounded-2xl bg-[#FFFFFF] hover:bg-[#EEF2FF] border border-[#DCE7F7] hover:border-[#4338CA] transition-all cursor-pointer flex flex-col gap-3 shadow-xs"
          >
            <div className="w-11 h-11 rounded-xl bg-[#E0E7FF] text-[#4338CA] flex items-center justify-center group-hover:bg-[#4338CA] group-hover:text-white transition-colors">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">
                Assignment Form
              </h3>
              <p className="mt-1 text-xs text-[#476285] leading-relaxed">
                Creates both a shareable public form URL and a linked student assignment with start date, deadline, presentation date, and target class.
              </p>
            </div>
            <span className="mt-auto text-xs font-semibold text-[#4338CA]">
              Create Assignment Form →
            </span>
          </button>
        </div>
      </Modal>
    </div>
  );
}
