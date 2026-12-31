import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Link2,
  Megaphone,
  MessageSquare,
  Paperclip,
  Pencil,
  Radio,
  RefreshCw,
  Search,
  Send,
  Smile,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import {
  formatDateTime,
  formatShortDate,
  getUniqueFormUrl,
  isSafeExternalUrl,
  isSafeFormLink,
  matchesClassScope,
  normalizeUrl,
} from '../../utils/academicLogic';
import {
  formatFileSizeLabel,
  isSafeAnnouncementFileUrl,
  isSafeImageDataOrUrl,
  validateAnnouncementFile,
} from '../../utils/security';
import { fileToCompressedDataUrl } from '../../utils/imageUpload';
import type {
  Announcement,
  AnnouncementLink,
  AssignmentAttachment,
} from '../../types/academic';
import {
  btnEmeraldClass,
  btnSecondaryClass,
  ImageLightbox,
  inputClass,
  labelClass,
  Modal,
  StatusBadge,
} from '../ui/Primitives';

export interface AnnouncementFormPreset {
  formId: string;
  formTitle: string;
  formUrl: string;
  batchName: string;
}

const QUICK_EMOJIS = [
  '📢',
  '🎉',
  '🚀',
  '📌',
  '⏰',
  '✅',
  '📝',
  '💡',
  '🔥',
  '👏',
  '📚',
  '💻',
  '🎓',
  '⚠️',
  '📅',
  '🔗',
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function TeacherAnnouncements({
  openCreateAnn,
  onCloseCreateAnn,
  onOpenCreateAnn,
  formPreset,
  onClearFormPreset,
  onOpenShareForm,
}: {
  openCreateAnn: boolean;
  onOpenCreateAnn: () => void;
  onCloseCreateAnn: () => void;
  formPreset?: AnnouncementFormPreset | null;
  onClearFormPreset?: () => void;
  onOpenShareForm?: (formId: string) => void;
}) {
  const {
    announcements,
    forms,
    batches,
    activeClass,
    account,
    saveAnnouncement,
    deleteAnnouncement,
    pushToast,
  } = useCampus();

  const [tab, setTab] = useState<'published' | 'scheduled' | 'draft' | 'archived'>('published');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);

  // Composer state
  const [chatTitle, setChatTitle] = useState('');
  const [chatBody, setChatBody] = useState('');
  const [chatCategory, setChatCategory] = useState<Announcement['category']>('general');
  const [chatBatch, setChatBatch] = useState(activeClass?.name || 'All Batches');
  const [chatFormId, setChatFormId] = useState('');
  const [chatImageUrl, setChatImageUrl] = useState('');
  const [chatAttachments, setChatAttachments] = useState<AssignmentAttachment[]>([]);
  const [chatLinks, setChatLinks] = useState<AnnouncementLink[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [activeTool, setActiveTool] = useState<'emoji' | 'image' | 'file' | 'link' | null>(null);

  // Attachment tool input state
  const [imageInputUrl, setImageInputUrl] = useState('');
  const [imageProcessing, setImageProcessing] = useState(false);
  const [fileInputName, setFileInputName] = useState('');
  const [fileInputUrl, setFileInputUrl] = useState('');
  const [fileProcessing, setFileProcessing] = useState(false);
  const [linkLabelInput, setLinkLabelInput] = useState('');
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [toolError, setToolError] = useState('');

  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  // Edit / Advanced Schedule Modal state
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<Announcement['category']>('general');
  const [batchName, setBatchName] = useState(activeClass?.name || 'All Batches');
  const [modalFormId, setModalFormId] = useState('');
  const [modalImageUrl, setModalImageUrl] = useState('');
  const [modalAttachments, setModalAttachments] = useState<AssignmentAttachment[]>([]);
  const [modalLinks, setModalLinks] = useState<AnnouncementLink[]>([]);
  const [modalLinkLabel, setModalLinkLabel] = useState('');
  const [modalLinkUrl, setModalLinkUrl] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const modalImageInputRef = useRef<HTMLInputElement | null>(null);
  const modalDocInputRef = useRef<HTMLInputElement | null>(null);

  // Keep inline composer batch aligned when class filter changes (unless composing)
  useEffect(() => {
    if (
      !chatBody.trim() &&
      !formPreset &&
      !chatImageUrl &&
      chatAttachments.length === 0 &&
      chatLinks.length === 0
    ) {
      setChatBatch(activeClass?.name || 'All Batches');
    }
  }, [activeClass?.name, chatBody, chatImageUrl, chatAttachments.length, chatLinks.length, formPreset]);

  // Pre-fill composer when triggered from Forms ("Send to Announcements")
  useEffect(() => {
    if (!formPreset) return;
    setTab('published');
    setChatFormId(formPreset.formId);
    setChatBatch(formPreset.batchName || activeClass?.name || 'All Batches');
    setChatCategory('general');
    setChatTitle(`${formPreset.formTitle} — Form Link`);
    setChatBody(
      `Please submit your response for "${formPreset.formTitle}" using the attached form link below.`
    );
    onClearFormPreset?.();
    window.setTimeout(() => chatInputRef.current?.focus(), 60);
  }, [activeClass?.name, formPreset, onClearFormPreset]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setHeaderMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [headerMenuOpen]);

  const markTyping = () => {
    setIsTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setIsTyping(false), 1200);
  };

  const classTarget = useMemo(
    () => (activeClass ? { id: activeClass.id, name: activeClass.name } : null),
    [activeClass]
  );

  const scopedAnnouncements = useMemo(
    () =>
      !classTarget
        ? announcements
        : announcements.filter((a) => matchesClassScope(a, classTarget)),
    [announcements, classTarget]
  );

  const tabCounts = useMemo(
    () => ({
      published: scopedAnnouncements.filter((a) => a.status === 'published').length,
      scheduled: scopedAnnouncements.filter((a) => a.status === 'scheduled').length,
      draft: scopedAnnouncements.filter((a) => a.status === 'draft').length,
      archived: scopedAnnouncements.filter((a) => a.status === 'archived').length,
    }),
    [scopedAnnouncements]
  );

  const filteredAnnouncements = useMemo(
    () =>
      scopedAnnouncements
        .filter((a) => {
          if (a.status !== tab) return false;
          if (search.trim()) {
            const q = search.toLowerCase();
            const attText = (a.attachments || []).map((att) => att.name).join(' ');
            const linkText = (a.links || []).map((l) => `${l.label} ${l.url}`).join(' ');
            const hay = `${a.title} ${a.body} ${a.batchName} ${a.formTitle || ''} ${attText} ${linkText}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.publishedAt || b.scheduledFor || 0).getTime() -
            new Date(a.publishedAt || a.scheduledFor || 0).getTime()
        ),
    [scopedAnnouncements, tab, search]
  );

  const selectedChatForm = useMemo(
    () => forms.find((f) => f.id === chatFormId) || null,
    [forms, chatFormId]
  );

  const hasComposerContent =
    Boolean(chatBody.trim()) ||
    Boolean(selectedChatForm) ||
    Boolean(chatImageUrl) ||
    chatAttachments.length > 0 ||
    chatLinks.length > 0;

  const copyFormLink = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
      pushToast('Link copied to clipboard.');
    } catch {
      pushToast(url, 'info');
    }
  };

  const insertEmoji = (emoji: string) => {
    setChatBody((prev) => `${prev}${emoji}`.slice(0, 5000));
    markTyping();
    window.setTimeout(() => chatInputRef.current?.focus(), 20);
  };

  const handleImageUpload = async (
    file: File | undefined,
    target: 'composer' | 'modal'
  ) => {
    if (!file) return;
    setToolError('');
    if (target === 'composer') setImageProcessing(true);
    try {
      const compressed = await fileToCompressedDataUrl(file, 960, 0.78);
      if (target === 'composer') {
        setChatImageUrl(compressed);
        setActiveTool(null);
      } else {
        setModalImageUrl(compressed);
      }
      pushToast('Image attached to announcement.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not attach image.';
      if (target === 'composer') setToolError(msg);
      else setError(msg);
    } finally {
      if (target === 'composer') setImageProcessing(false);
    }
  };

  const handleAttachImageUrl = () => {
    setToolError('');
    const normalized = normalizeUrl(imageInputUrl);
    if (!isSafeImageDataOrUrl(normalized)) {
      setToolError('Please enter a valid https:// image URL.');
      return;
    }
    setChatImageUrl(normalized);
    setImageInputUrl('');
    setActiveTool(null);
  };

  const handleDocUpload = async (
    file: File | undefined,
    target: 'composer' | 'modal'
  ) => {
    if (!file) return;
    setToolError('');
    const list = target === 'composer' ? chatAttachments : modalAttachments;
    if (list.length >= 5) {
      const msg = 'Maximum 5 file attachments allowed per announcement.';
      if (target === 'composer') setToolError(msg);
      else setError(msg);
      return;
    }

    const check = validateAnnouncementFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!check.ok) {
      if (target === 'composer') setToolError(check.error || 'Invalid file.');
      else setError(check.error || 'Invalid file.');
      return;
    }

    if (target === 'composer') setFileProcessing(true);
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      // Normalize mime prefix if browser gave generic application/octet-stream for valid extension
      const base64Part = rawDataUrl.split(',')[1] || '';
      const safeDataUrl = `data:${check.normalizedMime};base64,${base64Part}`;
      if (!isSafeAnnouncementFileUrl(safeDataUrl)) {
        throw new Error('File exceeds allowed Firestore document budget. Attach via Link instead.');
      }
      const nextAtt: AssignmentAttachment = {
        id: makeId('att'),
        name: file.name.trim().slice(0, 175),
        url: safeDataUrl,
        sizeLabel: formatFileSizeLabel(file.size),
      };
      if (target === 'composer') {
        setChatAttachments((prev) => [...prev, nextAtt]);
        setActiveTool(null);
      } else {
        setModalAttachments((prev) => [...prev, nextAtt]);
      }
      pushToast(`Attached "${nextAtt.name}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not read selected file.';
      if (target === 'composer') setToolError(msg);
      else setError(msg);
    } finally {
      if (target === 'composer') setFileProcessing(false);
    }
  };

  const handleAttachCloudFileUrl = () => {
    setToolError('');
    if (chatAttachments.length >= 5) {
      setToolError('Maximum 5 file attachments allowed per announcement.');
      return;
    }
    const normalized = normalizeUrl(fileInputUrl);
    if (!isSafeExternalUrl(normalized)) {
      setToolError('Please enter a valid http:// or https:// file link.');
      return;
    }
    let fallbackName = 'Attached Document';
    try {
      const parsed = new URL(normalized);
      const seg = parsed.pathname.split('/').filter(Boolean).pop();
      fallbackName = seg ? decodeURIComponent(seg).slice(0, 80) : parsed.hostname;
    } catch {
      // keep default
    }
    const nextAtt: AssignmentAttachment = {
      id: makeId('att'),
      name: (fileInputName.trim() || fallbackName).slice(0, 175),
      url: normalized.slice(0, 500),
      sizeLabel: 'Cloud File',
    };
    setChatAttachments((prev) => [...prev, nextAtt]);
    setFileInputName('');
    setFileInputUrl('');
    setActiveTool(null);
  };

  const handleAddComposerLink = () => {
    setToolError('');
    if (chatLinks.length >= 5) {
      setToolError('Maximum 5 links allowed per announcement.');
      return;
    }
    const normalized = normalizeUrl(linkUrlInput);
    if (!isSafeExternalUrl(normalized)) {
      setToolError('Please enter a valid http:// or https:// URL.');
      return;
    }
    let autoLabel = 'Open Link';
    try {
      autoLabel = new URL(normalized).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }
    const nextLink: AnnouncementLink = {
      id: makeId('lnk'),
      label: (linkLabelInput.trim() || autoLabel).slice(0, 115),
      url: normalized.slice(0, 500),
    };
    setChatLinks((prev) => [...prev, nextLink]);
    setLinkLabelInput('');
    setLinkUrlInput('');
    setActiveTool(null);
  };

  const handleAddModalLink = () => {
    setError('');
    if (modalLinks.length >= 5) {
      setError('Maximum 5 links allowed per announcement.');
      return;
    }
    const normalized = normalizeUrl(modalLinkUrl);
    if (!isSafeExternalUrl(normalized)) {
      setError('Please enter a valid http:// or https:// URL.');
      return;
    }
    let autoLabel = 'Open Link';
    try {
      autoLabel = new URL(normalized).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }
    setModalLinks((prev) => [
      ...prev,
      {
        id: makeId('lnk'),
        label: (modalLinkLabel.trim() || autoLabel).slice(0, 115),
        url: normalized.slice(0, 500),
      },
    ]);
    setModalLinkLabel('');
    setModalLinkUrl('');
  };

  const handleQuickSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedBody = chatBody.trim();
    if (!hasComposerContent) return;

    const resolvedBody =
      trimmedBody ||
      (selectedChatForm
        ? `Please open and submit "${selectedChatForm.title}" via the attached form link.`
        : chatAttachments.length > 0
        ? `Shared ${chatAttachments.length} attachment${chatAttachments.length > 1 ? 's' : ''} for ${chatBatch}.`
        : chatLinks.length > 0
        ? `Shared resource link${chatLinks.length > 1 ? 's' : ''} for ${chatBatch}.`
        : 'Shared an image announcement.');

    const derivedTitle =
      chatTitle.trim() ||
      (selectedChatForm
        ? selectedChatForm.title
        : chatAttachments[0]?.name
        ? `Update: ${chatAttachments[0].name}`
        : resolvedBody.split('\n')[0].slice(0, 80));

    setSendingChat(true);
    try {
      const formUrl = selectedChatForm ? getUniqueFormUrl(selectedChatForm.id) : undefined;
      const next: Announcement = {
        id: makeId('ann'),
        title: derivedTitle.slice(0, 175),
        body: resolvedBody.slice(0, 5000),
        category: chatCategory,
        batchName: chatBatch,
        status: 'published',
        publishedAt: new Date().toISOString(),
        ...(selectedChatForm
          ? {
              formId: selectedChatForm.id,
              formTitle: selectedChatForm.title.slice(0, 175),
              formUrl,
            }
          : {}),
        ...(chatImageUrl && isSafeImageDataOrUrl(chatImageUrl) ? { imageUrl: chatImageUrl } : {}),
        ...(chatAttachments.length > 0 ? { attachments: chatAttachments } : {}),
        ...(chatLinks.length > 0 ? { links: chatLinks } : {}),
        authorName: account?.displayName || 'Sir Tatheer',
        createdBy: account?.uid || 'teacher_root',
      };
      await saveAnnouncement(next, true);
      setChatTitle('');
      setChatBody('');
      setChatFormId('');
      setChatImageUrl('');
      setChatAttachments([]);
      setChatLinks([]);
      setActiveTool(null);
      setToolError('');
      setIsTyping(false);
      setTab('published');
    } finally {
      setSendingChat(false);
    }
  };

  const openNewModal = (presetMode?: 'scheduled' | 'draft') => {
    setHeaderMenuOpen(false);
    setEditingAnn(null);
    setTitle(chatTitle.trim());
    setBody(chatBody.trim());
    setCategory(chatCategory);
    setBatchName(chatBatch || activeClass?.name || 'All Batches');
    setModalFormId(chatFormId);
    setModalImageUrl(chatImageUrl);
    setModalAttachments(chatAttachments);
    setModalLinks(chatLinks);
    setModalLinkLabel('');
    setModalLinkUrl('');
    if (presetMode === 'scheduled') {
      const plusTwoHours = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, '0');
      setScheduledFor(
        `${plusTwoHours.getFullYear()}-${pad(plusTwoHours.getMonth() + 1)}-${pad(
          plusTwoHours.getDate()
        )}T${pad(plusTwoHours.getHours())}:${pad(plusTwoHours.getMinutes())}`
      );
    } else {
      setScheduledFor('');
    }
    setError('');
    onOpenCreateAnn();
  };

  const openEditModal = (ann: Announcement) => {
    setEditingAnn(ann);
    setTitle(ann.title);
    setBody(ann.body);
    setCategory(ann.category);
    setBatchName(ann.batchName);
    setModalFormId(ann.formId || '');
    setModalImageUrl(ann.imageUrl || '');
    setModalAttachments(ann.attachments || []);
    setModalLinks(ann.links || []);
    setModalLinkLabel('');
    setModalLinkUrl('');
    setScheduledFor(ann.scheduledFor ? ann.scheduledFor.slice(0, 16) : '');
    setError('');
    onOpenCreateAnn();
  };

  const closeModal = () => {
    setEditingAnn(null);
    setError('');
    onCloseCreateAnn();
  };

  const handleSaveModal = async (status: Announcement['status']) => {
    if (!title.trim() || !body.trim()) {
      setError('Title and message body are required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const pickedForm = modalFormId ? forms.find((f) => f.id === modalFormId) : undefined;
      const next: Announcement = {
        id: editingAnn?.id || makeId('ann'),
        title: title.trim().slice(0, 175),
        body: body.trim().slice(0, 5000),
        category,
        batchName,
        status,
        ...(status === 'scheduled' && scheduledFor
          ? { scheduledFor: new Date(scheduledFor).toISOString() }
          : {}),
        ...(status === 'published'
          ? { publishedAt: editingAnn?.publishedAt || new Date().toISOString() }
          : {}),
        ...(pickedForm
          ? {
              formId: pickedForm.id,
              formTitle: pickedForm.title.slice(0, 175),
              formUrl: getUniqueFormUrl(pickedForm.id),
            }
          : {}),
        ...(modalImageUrl && isSafeImageDataOrUrl(modalImageUrl)
          ? { imageUrl: modalImageUrl }
          : {}),
        ...(modalAttachments.length > 0 ? { attachments: modalAttachments } : {}),
        ...(modalLinks.length > 0 ? { links: modalLinks } : {}),
        authorName: editingAnn?.authorName || account?.displayName || 'Sir Tatheer',
        createdBy: editingAnn?.createdBy || account?.uid || 'teacher_root',
      };
      await saveAnnouncement(next, status === 'published' && editingAnn?.status !== 'published');
      setEditingAnn(null);
      setTitle('');
      setBody('');
      setModalFormId('');
      setModalImageUrl('');
      setModalAttachments([]);
      setModalLinks([]);
      setScheduledFor('');
      onCloseCreateAnn();
      setTab(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save announcement.');
    } finally {
      setSaving(false);
    }
  };

  const tabItems = [
    { id: 'published', label: `Published (${tabCounts.published})`, icon: Send },
    { id: 'scheduled', label: `Scheduled (${tabCounts.scheduled})`, icon: Clock },
    { id: 'draft', label: `Drafts (${tabCounts.draft})`, icon: FileText },
    { id: 'archived', label: `Archived (${tabCounts.archived})`, icon: Archive },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Mockup-Matched Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)] shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div className="hidden sm:block w-px h-9 bg-[#DCE7F7] shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F274A] leading-tight">
                Announcements
              </h2>
              {activeClass && (
                <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                  {activeClass.name}
                </span>
              )}
            </div>
            <p className="text-xs text-[#526F99] mt-0.5">
              Share important updates with your students
            </p>
          </div>
        </div>

        <div className="relative" ref={headerMenuRef}>
          <button
            type="button"
            onClick={() => setHeaderMenuOpen((v) => !v)}
            aria-expanded={headerMenuOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] hover:border-[#93C5FD] text-xs font-semibold text-[#0F274A] shadow-xs cursor-pointer transition-colors"
          >
            <CalendarClock className="w-4 h-4 text-[#1D4ED8]" />
            <span>Schedule / Draft</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#526F99]" />
          </button>

          {headerMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-52 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] shadow-lg py-1.5 z-30"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => openNewModal('scheduled')}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#0F274A] hover:bg-[#EFF6FF] flex items-center gap-2 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Schedule Announcement
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => openNewModal('draft')}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#0F274A] hover:bg-[#EFF6FF] flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Create Draft
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Pills Row + Search Pill */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 pb-1">
          {tabItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <div key={item.id} className="relative pb-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer tabular-nums ${
                    active
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]'
                      : 'bg-[#FFFFFF] border border-[#DCE7F7] text-[#0F274A] hover:border-[#93C5FD] shadow-xs'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : 'text-[#1D4ED8]'}`} />
                  <span>{item.label}</span>
                </button>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2 right-2 bottom-0 h-[2px] rounded-full bg-[#1D4ED8]"
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search messages…"
            aria-label="Search messages"
            className="w-full pl-10 pr-4 py-2 text-xs bg-[#FFFFFF] border border-[#DCE7F7] rounded-full text-[#0F274A] placeholder:text-[#7D95B5] shadow-xs focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Unified Broadcast Channel Card */}
      <div className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-2xl overflow-hidden shadow-xs flex flex-col">
        {/* Stream Top Bar */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FFFFFF] border-b border-[#E5EEFA] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_4px_12px_-2px_rgba(37,99,235,0.4)] shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0F274A] truncate">
                SMIT Edu Broadcast Channel : {chatBatch}
              </div>
              <div className="text-xs text-[#526F99] truncate">
                {isTyping ? (
                  <span className="text-[#1D4ED8] font-semibold">Admin is typing message…</span>
                ) : (
                  'Real-time announcements & clickable form links for students'
                )}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[11px] font-semibold text-[#15803D] shrink-0">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            <span>Live Sync</span>
            <RefreshCw className="w-3 h-3 text-[#1D4ED8]" />
          </span>
        </div>

        {/* Message Feed */}
        <div className="p-4 sm:p-5 space-y-3 max-h-[520px] overflow-y-auto bg-[#FFFFFF]">
          {filteredAnnouncements.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#BFDBFE] bg-[#F8FBFF]/50 py-11 px-6 flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#1D4ED8] mb-3.5 shadow-xs">
                <Megaphone className="w-7 h-7" />
              </div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">
                No {tab} announcements
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#476285] max-w-sm leading-relaxed">
                Type a message below and press Enter or Send to broadcast instantly to students.
              </p>
            </div>
          ) : (
            filteredAnnouncements.map((ann) => {
              const attachedFormUrl =
                ann.formUrl || (ann.formId ? getUniqueFormUrl(ann.formId) : undefined);
              const attachedFormLabel =
                ann.formTitle ||
                (ann.formId ? forms.find((f) => f.id === ann.formId)?.title : undefined) ||
                'Campus Form';
              const validAttachments = (ann.attachments || []).filter(
                (att) => att.url && isSafeAnnouncementFileUrl(att.url)
              );
              const validLinks = (ann.links || []).filter((lnk) => isSafeExternalUrl(lnk.url));

              return (
                <article
                  key={ann.id}
                  className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-2xl rounded-tl-sm p-4 shadow-xs hover:border-[#93C5FD] transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#526F99] mb-1">
                        <span className="font-bold text-[#1D4ED8] capitalize">{ann.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] font-mono text-[10px] font-semibold">
                          {ann.batchName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ann.authorName}</span>
                      </div>
                      <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#0F274A] leading-snug">
                        {ann.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                      <StatusBadge status={ann.status} />
                      {ann.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() =>
                            void saveAnnouncement(
                              { ...ann, status: 'published', publishedAt: new Date().toISOString() },
                              true
                            )
                          }
                          className="px-2 py-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          Publish
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(ann)}
                        aria-label={`Edit ${ann.title}`}
                        className="p-1.5 rounded-lg text-[#526F99] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {ann.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => void saveAnnouncement({ ...ann, status: 'archived' }, false)}
                          aria-label={`Archive ${ann.title}`}
                          className="p-1.5 rounded-lg text-[#526F99] hover:text-[#0F274A] hover:bg-[#EFF6FF] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteAnnouncement(ann.id)}
                        aria-label={`Delete ${ann.title}`}
                        className="p-1.5 rounded-lg text-[#526F99] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 text-xs sm:text-sm text-[#39557D] leading-relaxed whitespace-pre-line">
                    {ann.body}
                  </p>

                  {/* Attached Image */}
                  {ann.imageUrl && isSafeImageDataOrUrl(ann.imageUrl) && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setLightboxImage({ src: ann.imageUrl!, title: ann.title })}
                        className="block rounded-xl overflow-hidden border border-[#DCE7F7] hover:border-[#2563EB] transition-colors cursor-pointer max-w-xs"
                      >
                        <img
                          src={ann.imageUrl}
                          alt={ann.title}
                          referrerPolicy="no-referrer"
                          className="max-h-52 w-auto object-cover"
                        />
                      </button>
                    </div>
                  )}

                  {/* Attached Files */}
                  {validAttachments.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {validAttachments.map((att) => {
                        const isDataUri = att.url.startsWith('data:');
                        return (
                          <a
                            key={att.id}
                            href={att.url}
                            download={isDataUri ? att.name : undefined}
                            target={isDataUri ? undefined : '_blank'}
                            rel={isDataUri ? undefined : 'noopener noreferrer'}
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE7F7] hover:border-[#2563EB] text-xs text-[#0F274A] transition-colors"
                          >
                            <Paperclip className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                            <span className="font-semibold truncate max-w-[180px]">{att.name}</span>
                            <span className="font-mono text-[10.5px] text-[#526F99]">{att.sizeLabel}</span>
                            <Download className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {/* Attached External Links */}
                  {validLinks.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {validLinks.map((lnk) => (
                        <a
                          key={lnk.id}
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] transition-colors"
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[200px]">{lnk.label}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Embedded Interactive Form Card */}
                  {(ann.formId || (attachedFormUrl && isSafeFormLink(attachedFormUrl))) && (
                    <div className="mt-3 p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                          <FileSpreadsheet className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F274A] truncate">
                            {attachedFormLabel}
                          </div>
                          {attachedFormUrl && (
                            <div className="text-[10.5px] font-mono text-[#1D4ED8] truncate max-w-[240px] sm:max-w-sm">
                              {attachedFormUrl}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {attachedFormUrl && (
                          <button
                            type="button"
                            onClick={() => void copyFormLink(attachedFormUrl, ann.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-[#C7D7EE] text-[#0F274A] hover:border-[#1D4ED8] rounded-lg cursor-pointer"
                          >
                            {copiedId === ann.id ? (
                              <Check className="w-3 h-3 text-[#16A34A]" />
                            ) : (
                              <Copy className="w-3 h-3 text-[#1D4ED8]" />
                            )}
                            {copiedId === ann.id ? 'Copied' : 'Copy URL'}
                          </button>
                        )}
                        {ann.formId && onOpenShareForm && (
                          <button
                            type="button"
                            onClick={() => onOpenShareForm(ann.formId!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Open Form
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-end gap-1.5 text-[10.5px] font-mono text-[#6B82A3]">
                    <span>
                      {ann.publishedAt
                        ? formatDateTime(ann.publishedAt)
                        : ann.scheduledFor
                        ? `Scheduled ${formatShortDate(ann.scheduledFor)}`
                        : 'Saved'}
                    </span>
                    {ann.status === 'published' && (
                      <CheckCheck className="w-3.5 h-3.5 text-[#1D4ED8]" aria-label="Delivered" />
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Bottom Composer */}
        <form
          onSubmit={handleQuickSend}
          className="border-t border-[#E5EEFA] bg-[#FFFFFF] p-4 sm:p-5 space-y-3"
        >
          {/* Pill Selectors Row */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative inline-flex items-center">
              <GraduationCap className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 pointer-events-none" />
              <select
                aria-label="Broadcast audience class"
                value={chatBatch}
                onChange={(e) => setChatBatch(e.target.value)}
                className="pl-8 pr-7 py-1.5 text-xs font-semibold bg-[#FFFFFF] border border-[#DCE7F7] rounded-full text-[#0F274A] shadow-xs cursor-pointer focus:outline-none focus:border-[#2563EB]"
              >
                <option value="All Batches">All Classes</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>

            <div className="relative inline-flex items-center">
              <Users className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 pointer-events-none" />
              <select
                aria-label="Announcement category"
                value={chatCategory}
                onChange={(e) => setChatCategory(e.target.value as Announcement['category'])}
                className="pl-8 pr-7 py-1.5 text-xs font-semibold bg-[#FFFFFF] border border-[#DCE7F7] rounded-full text-[#0F274A] shadow-xs cursor-pointer focus:outline-none focus:border-[#2563EB]"
              >
                <option value="general">General</option>
                <option value="deadline">Deadline</option>
                <option value="event">Event</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Link2 className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Attach Form URL"
                value={chatFormId}
                onChange={(e) => {
                  const nextFormId = e.target.value;
                  setChatFormId(nextFormId);
                  const found = forms.find((f) => f.id === nextFormId);
                  if (found && !chatTitle.trim()) {
                    setChatTitle(`${found.title} — Form Link`);
                  }
                }}
                className="w-full pl-8 pr-7 py-1.5 text-xs font-semibold bg-[#FFFFFF] border border-[#DCE7F7] rounded-full text-[#0F274A] shadow-xs cursor-pointer truncate focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">Attach Form URL (Optional)…</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title} ({f.batchName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Title Input */}
          <div className="flex items-center gap-2.5 px-3.5 py-2 bg-[#FFFFFF] border border-[#DCE7F7] rounded-xl focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
            <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <input
              value={chatTitle}
              onChange={(e) => {
                setChatTitle(e.target.value);
                markTyping();
              }}
              placeholder="Announcement title (optional – auto-fills from message)"
              aria-label="Announcement title"
              className="w-full text-xs sm:text-sm font-medium bg-transparent text-[#0F274A] placeholder:text-[#7D95B5] focus:outline-none"
            />
          </div>

          {/* Message Textarea */}
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-[#FFFFFF] border border-[#DCE7F7] rounded-2xl focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
            <MessageSquare className="w-4 h-4 text-[#1D4ED8] mt-1 shrink-0" />
            <textarea
              ref={chatInputRef}
              rows={3}
              maxLength={5000}
              value={chatBody}
              onChange={(e) => {
                setChatBody(e.target.value);
                markTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleQuickSend();
                }
              }}
              placeholder="Type an announcement for students… (Press Enter to send, Shift+Enter for new line)"
              aria-label="Type announcement message"
              className="flex-1 text-xs sm:text-sm bg-transparent text-[#0F274A] placeholder:text-[#7D95B5] focus:outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Pending Attachments Preview Chips */}
          {(selectedChatForm || chatImageUrl || chatAttachments.length > 0 || chatLinks.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE7F7]">
              {selectedChatForm && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-semibold text-[#1D4ED8]">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span className="truncate max-w-[160px]">{selectedChatForm.title}</span>
                  <button
                    type="button"
                    aria-label="Remove attached form"
                    onClick={() => setChatFormId('')}
                    className="hover:text-[#0F274A] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {chatImageUrl && (
                <span className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-white border border-[#DCE7F7] text-[11px] font-semibold text-[#0F274A]">
                  <img
                    src={chatImageUrl}
                    alt="Attachment preview"
                    className="w-6 h-6 rounded object-cover"
                  />
                  <span>Image attached</span>
                  <button
                    type="button"
                    aria-label="Remove attached image"
                    onClick={() => setChatImageUrl('')}
                    className="text-[#526F99] hover:text-[#DC2626] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {chatAttachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#DCE7F7] text-[11px] font-semibold text-[#0F274A]"
                >
                  <Paperclip className="w-3 h-3 text-[#1D4ED8]" />
                  <span className="truncate max-w-[150px]">{att.name}</span>
                  <span className="font-mono text-[10px] text-[#526F99]">{att.sizeLabel}</span>
                  <button
                    type="button"
                    aria-label={`Remove file ${att.name}`}
                    onClick={() =>
                      setChatAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                    className="text-[#526F99] hover:text-[#DC2626] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}

              {chatLinks.map((lnk) => (
                <span
                  key={lnk.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#BFDBFE] text-[11px] font-semibold text-[#1D4ED8]"
                >
                  <Link2 className="w-3 h-3" />
                  <span className="truncate max-w-[150px]">{lnk.label}</span>
                  <button
                    type="button"
                    aria-label={`Remove link ${lnk.label}`}
                    onClick={() =>
                      setChatLinks((prev) => prev.filter((item) => item.id !== lnk.id))
                    }
                    className="text-[#526F99] hover:text-[#DC2626] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Active Composer Tool Panel (Emoji / Image / File / Link) */}
          {activeTool && (
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#DCE7F7] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F274A]">
                  {activeTool === 'emoji'
                    ? 'Insert Emoji'
                    : activeTool === 'image'
                    ? 'Attach Image'
                    : activeTool === 'file'
                    ? 'Attach Document or Cloud File'
                    : 'Attach Clickable Link'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool(null);
                    setToolError('');
                  }}
                  aria-label="Close attachment tool"
                  className="p-1 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {toolError && (
                <div className="p-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                  {toolError}
                </div>
              )}

              {activeTool === 'emoji' && (
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => insertEmoji(em)}
                      className="w-9 h-9 rounded-lg bg-white border border-[#DCE7F7] hover:border-[#2563EB] text-base flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {activeTool === 'image' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    ref={imageFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleImageUpload(file, 'composer');
                    }}
                  />
                  <button
                    type="button"
                    disabled={imageProcessing}
                    onClick={() => imageFileInputRef.current?.click()}
                    className={btnSecondaryClass}
                  >
                    <Upload className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    {imageProcessing ? 'Processing…' : 'Upload Image'}
                  </button>
                  <span className="text-[11px] text-[#526F99] text-center">or</span>
                  <input
                    value={imageInputUrl}
                    onChange={(e) => setImageInputUrl(e.target.value)}
                    placeholder="Paste image URL (https://...)"
                    className={`${inputClass} flex-1 py-1.5 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={handleAttachImageUrl}
                    className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Add Image URL
                  </button>
                </div>
              )}

              {activeTool === 'file' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={docFileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip,.jpg,.jpeg,.png,.webp,.gif"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleDocUpload(file, 'composer');
                      }}
                    />
                    <button
                      type="button"
                      disabled={fileProcessing}
                      onClick={() => docFileInputRef.current?.click()}
                      className={btnSecondaryClass}
                    >
                      <Upload className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      {fileProcessing ? 'Attaching…' : 'Upload File (PDF, DOC, ZIP ≤ 350 KB)'}
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      value={fileInputName}
                      onChange={(e) => setFileInputName(e.target.value)}
                      placeholder="File label (e.g., Week 4 Slides.pdf)"
                      className={`${inputClass} sm:w-48 py-1.5 text-xs`}
                    />
                    <input
                      value={fileInputUrl}
                      onChange={(e) => setFileInputUrl(e.target.value)}
                      placeholder="Or paste Drive / Cloud file URL (https://...)"
                      className={`${inputClass} flex-1 py-1.5 text-xs`}
                    />
                    <button
                      type="button"
                      onClick={handleAttachCloudFileUrl}
                      className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Attach File URL
                    </button>
                  </div>
                </div>
              )}

              {activeTool === 'link' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    value={linkLabelInput}
                    onChange={(e) => setLinkLabelInput(e.target.value)}
                    placeholder="Link label (e.g., Zoom Recording / Repo)"
                    className={`${inputClass} sm:w-56 py-1.5 text-xs`}
                  />
                  <input
                    value={linkUrlInput}
                    onChange={(e) => setLinkUrlInput(e.target.value)}
                    placeholder="https://..."
                    className={`${inputClass} flex-1 py-1.5 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={handleAddComposerLink}
                    className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Add Link
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bottom Toolbar matching mockup */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Insert emoji"
                onClick={() => {
                  setToolError('');
                  setActiveTool((prev) => (prev === 'emoji' ? null : 'emoji'));
                }}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === 'emoji'
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                    : 'bg-[#F8FBFF] border-[#DCE7F7] text-[#39557D] hover:border-[#93C5FD]'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label="Attach image"
                onClick={() => {
                  setToolError('');
                  setActiveTool((prev) => (prev === 'image' ? null : 'image'));
                }}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === 'image' || chatImageUrl
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                    : 'bg-[#F8FBFF] border-[#DCE7F7] text-[#39557D] hover:border-[#93C5FD]'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label="Attach file"
                onClick={() => {
                  setToolError('');
                  setActiveTool((prev) => (prev === 'file' ? null : 'file'));
                }}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === 'file' || chatAttachments.length > 0
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                    : 'bg-[#F8FBFF] border-[#DCE7F7] text-[#39557D] hover:border-[#93C5FD]'
                }`}
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label="Attach external link"
                onClick={() => {
                  setToolError('');
                  setActiveTool((prev) => (prev === 'link' ? null : 'link'));
                }}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  activeTool === 'link' || chatLinks.length > 0
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                    : 'bg-[#F8FBFF] border-[#DCE7F7] text-[#39557D] hover:border-[#93C5FD]'
                }`}
              >
                <Link2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4 ml-auto">
              <span className="font-mono text-[11px] text-[#6B82A3] tabular-nums">
                {chatBody.length} / 5000
              </span>
              <button
                type="submit"
                disabled={sendingChat || !hasComposerContent}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-xs sm:text-sm font-semibold shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)] disabled:opacity-50 cursor-pointer shrink-0 transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{sendingChat ? 'Sending…' : 'Send'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Schedule / Draft / Edit Announcement Modal */}
      <Modal
        open={openCreateAnn}
        onClose={closeModal}
        title={editingAnn ? 'Edit Announcement' : 'Schedule or Draft Announcement'}
        subtitle="Update message details, attach forms, files, images, or links, or schedule for later."
      >
        <div className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] text-sm text-[#991B1B]">{error}</div>
          )}
          <div>
            <label htmlFor="ann-title" className={labelClass}>Announcement Title *</label>
            <input
              id="ann-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              placeholder="e.g., Lab Timing Updated for Friday"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ann-batch" className={labelClass}>Audience Class</label>
              <select
                id="ann-batch"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className={inputClass}
              >
                <option value="All Batches">All Classes</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ann-cat" className={labelClass}>Category</label>
              <select
                id="ann-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as Announcement['category'])}
                className={inputClass}
              >
                <option value="general">General</option>
                <option value="deadline">Deadline</option>
                <option value="event">Event</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="ann-form" className={labelClass}>Attach Form URL (Optional)</label>
            <select
              id="ann-form"
              value={modalFormId}
              onChange={(e) => setModalFormId(e.target.value)}
              className={inputClass}
            >
              <option value="">None</option>
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title} ({f.batchName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ann-body" className={labelClass}>Message *</label>
            <textarea
              id="ann-body"
              rows={4}
              maxLength={5000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={inputClass}
              placeholder="Write the full announcement…"
            />
          </div>

          {/* Modal Image & File & Link Attachments */}
          <div className="space-y-3 p-3 rounded-xl bg-[#F8FBFF] border border-[#DCE7F7]">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={modalImageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleImageUpload(file, 'modal');
                }}
              />
              <button
                type="button"
                onClick={() => modalImageInputRef.current?.click()}
                className={btnSecondaryClass}
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#1D4ED8]" />
                {modalImageUrl ? 'Replace Image' : 'Attach Image'}
              </button>
              {modalImageUrl && (
                <button
                  type="button"
                  onClick={() => setModalImageUrl('')}
                  className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                >
                  Remove Image
                </button>
              )}

              <input
                ref={modalDocInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip,.jpg,.jpeg,.png,.webp,.gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleDocUpload(file, 'modal');
                }}
              />
              <button
                type="button"
                onClick={() => modalDocInputRef.current?.click()}
                className={btnSecondaryClass}
              >
                <Paperclip className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Attach File
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={modalLinkLabel}
                onChange={(e) => setModalLinkLabel(e.target.value)}
                placeholder="Link label"
                className={`${inputClass} sm:w-40 py-1.5 text-xs`}
              />
              <input
                value={modalLinkUrl}
                onChange={(e) => setModalLinkUrl(e.target.value)}
                placeholder="https://..."
                className={`${inputClass} flex-1 py-1.5 text-xs`}
              />
              <button
                type="button"
                onClick={handleAddModalLink}
                className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Add Link
              </button>
            </div>

            {(modalAttachments.length > 0 || modalLinks.length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {modalAttachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#DCE7F7] text-[11px] font-semibold text-[#0F274A]"
                  >
                    <Paperclip className="w-3 h-3 text-[#1D4ED8]" />
                    <span className="truncate max-w-[140px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setModalAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      className="text-[#526F99] hover:text-[#DC2626] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {modalLinks.map((lnk) => (
                  <span
                    key={lnk.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#BFDBFE] text-[11px] font-semibold text-[#1D4ED8]"
                  >
                    <Link2 className="w-3 h-3" />
                    <span className="truncate max-w-[140px]">{lnk.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setModalLinks((prev) => prev.filter((item) => item.id !== lnk.id))
                      }
                      className="text-[#526F99] hover:text-[#DC2626] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="ann-sched" className={labelClass}>Schedule for Later (Optional)</label>
            <input
              id="ann-sched"
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E5EEFA]">
            <button type="button" onClick={closeModal} className={btnSecondaryClass}>Cancel</button>
            <button type="button" disabled={saving} onClick={() => void handleSaveModal('draft')} className={btnSecondaryClass}>Save Draft</button>
            {scheduledFor && (
              <button type="button" disabled={saving} onClick={() => void handleSaveModal('scheduled')} className={btnSecondaryClass}>Schedule</button>
            )}
            <button type="button" disabled={saving} onClick={() => void handleSaveModal('published')} className={btnEmeraldClass}>
              {saving ? 'Saving…' : editingAnn ? 'Update & Publish' : 'Publish Now'}
            </button>
          </div>
        </div>
      </Modal>

      <ImageLightbox
        open={Boolean(lightboxImage)}
        src={lightboxImage?.src}
        title={lightboxImage?.title || 'Announcement Image'}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
