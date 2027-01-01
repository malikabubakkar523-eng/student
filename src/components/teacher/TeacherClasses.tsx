import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  MapPin,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import {
  computeStudentAnalytics,
  formatDateTime,
  formatShortDate,
  isSafeExternalUrl,
  matchesClassScope,
  normalizeBatchSlug,
  normalizeUrl,
} from '../../utils/academicLogic';
import type {
  Batch,
  CampusSession,
  SessionStatus,
  SessionType,
  TeacherNavPage,
} from '../../types/academic';
import {
  Avatar,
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

interface TeacherClassesProps {
  onNavigate: (page: TeacherNavPage) => void;
  onOpenAddStudent: () => void;
  onOpenCreateAnnouncement: () => void;
}

const SESSION_TYPES: Array<{ value: SessionType; label: string }> = [
  { value: 'lecture', label: 'Class Lecture' },
  { value: 'workshop', label: 'Practical Lab / Workshop' },
  { value: 'presentation', label: 'Project Presentation' },
  { value: 'office_hours', label: 'Mentoring / Office Hours' },
];

export function TeacherClasses({
  onNavigate,
  onOpenAddStudent,
  onOpenCreateAnnouncement,
}: TeacherClassesProps) {
  const {
    batches,
    activeClassId,
    activeClass,
    setActiveClassId,
    students,
    assignments,
    submissions,
    forms,
    sessions,
    account,
    saveBatch,
    deleteBatch,
    saveSession,
    deleteSession,
    pushToast,
  } = useCampus();

  const [classSearch, setClassSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [workspaceTab, setWorkspaceTab] = useState<'overview' | 'students' | 'sessions'>('overview');
  const [rosterSearch, setRosterSearch] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Create / Edit Class Modal State (ALL create inputs start blank)
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Batch | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsCode, setClsCode] = useState('');
  const [clsCourse, setClsCourse] = useState('');
  const [clsTerm, setClsTerm] = useState('');
  const [clsSession, setClsSession] = useState('');
  const [clsSchedule, setClsSchedule] = useState('');
  const [clsInstructor, setClsInstructor] = useState('');
  const [clsRoom, setClsRoom] = useState('');
  const [clsMeetingUrl, setClsMeetingUrl] = useState('');
  const [clsDescription, setClsDescription] = useState('');
  const [clsStatus, setClsStatus] = useState<Batch['status']>('active');
  const [clsError, setClsError] = useState('');
  const [clsSaving, setClsSaving] = useState(false);

  // Create / Edit Class Session Modal State (ALL create inputs start blank)
  const [sessModalOpen, setSessModalOpen] = useState(false);
  const [editingSess, setEditingSess] = useState<CampusSession | null>(null);
  const [sessTitle, setSessTitle] = useState('');
  const [sessType, setSessType] = useState<SessionType>('lecture');
  const [sessDescription, setSessDescription] = useState('');
  const [sessStart, setSessStart] = useState('');
  const [sessEnd, setSessEnd] = useState('');
  const [sessMeetingUrl, setSessMeetingUrl] = useState('');
  const [sessPresenterId, setSessPresenterId] = useState('');
  const [sessNotify, setSessNotify] = useState(true);
  const [sessError, setSessError] = useState('');
  const [sessSaving, setSessSaving] = useState(false);

  // Delete confirmation modal
  const [deletingClass, setDeletingClass] = useState<Batch | null>(null);

  const filteredClasses = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    return batches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return `${b.name} ${b.code} ${b.course} ${b.instructorName} ${b.session || ''} ${b.room || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [batches, classSearch, statusFilter]);

  const classStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        studentCount: number;
        activeStudents: number;
        assignmentCount: number;
        pendingReviews: number;
        openForms: number;
        upcomingSessions: number;
        avgScore: number | null;
      }
    >();

    for (const cls of batches) {
      const clsStudents = students.filter((s) =>
        matchesClassScope(s, cls, { includeGlobal: false })
      );
      const clsStuIds = new Set(clsStudents.map((s) => s.id));
      const clsAssignments = assignments.filter(
        (a) => a.status !== 'archived' && matchesClassScope(a, cls)
      );
      const clsSubmissions = submissions.filter((sub) => clsStuIds.has(sub.studentId));
      const pendingReviews = clsSubmissions.filter(
        (sub) => sub.evaluationStatus === 'pending_review'
      ).length;
      const openForms = forms.filter(
        (f) => f.status === 'published' && matchesClassScope({ batchName: f.batchName }, cls)
      ).length;
      const upcomingSessions = sessions.filter(
        (sess) =>
          sess.status !== 'completed' &&
          matchesClassScope({ batchId: sess.batchId, batchName: sess.batchName }, cls)
      ).length;

      const scored = clsSubmissions.filter((s) => typeof s.marks === 'number');
      let avgScore: number | null = null;
      if (scored.length > 0) {
        const totalPct = scored.reduce((acc, s) => {
          const asgn = assignments.find((a) => a.id === s.assignmentId);
          return acc + Math.min(100, Math.round(((s.marks ?? 0) / (asgn?.maxMarks || 100)) * 100));
        }, 0);
        avgScore = Math.round(totalPct / scored.length);
      }

      map.set(cls.id, {
        studentCount: clsStudents.length,
        activeStudents: clsStudents.filter((s) => s.status === 'active').length,
        assignmentCount: clsAssignments.length,
        pendingReviews,
        openForms,
        upcomingSessions,
        avgScore,
      });
    }
    return map;
  }, [batches, students, assignments, submissions, forms, sessions]);

  const globalSummary = useMemo(() => {
    const activeCount = batches.filter((b) => b.status === 'active').length;
    const upcomingCount = sessions.filter((s) => s.status !== 'completed').length;
    const liveCount = sessions.filter((s) => s.status === 'live').length;
    return {
      totalClasses: batches.length,
      activeClasses: activeCount,
      totalStudents: students.length,
      upcomingSessions: upcomingCount,
      liveSessions: liveCount,
    };
  }, [batches, students.length, sessions]);

  // Selected class workspace slices
  const focusedClass = activeClass;

  const focusedStudents = useMemo(() => {
    if (!focusedClass) return [];
    const list = students.filter((s) =>
      matchesClassScope(s, focusedClass, { includeGlobal: false })
    );
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) =>
      `${s.fullName} ${s.email} ${s.studentId} ${s.whatsapp}`.toLowerCase().includes(q)
    );
  }, [focusedClass, students, rosterSearch]);

  const focusedAnalyticsMap = useMemo(() => {
    if (!focusedClass) return new Map();
    const rows = computeStudentAnalytics(focusedStudents, assignments, submissions);
    return new Map(rows.map((r) => [r.studentId, r]));
  }, [focusedClass, focusedStudents, assignments, submissions]);

  const focusedAssignments = useMemo(() => {
    if (!focusedClass) return [];
    return assignments
      .filter((a) => a.status !== 'archived' && matchesClassScope(a, focusedClass))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [focusedClass, assignments]);

  const focusedForms = useMemo(() => {
    if (!focusedClass) return [];
    return forms
      .filter((f) => matchesClassScope({ batchName: f.batchName }, focusedClass))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [focusedClass, forms]);

  const focusedSessions = useMemo(() => {
    if (!focusedClass) return [];
    return sessions
      .filter((s) =>
        matchesClassScope({ batchId: s.batchId, batchName: s.batchName }, focusedClass)
      )
      .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
  }, [focusedClass, sessions]);

  const openCreateClassModal = () => {
    setEditingClass(null);
    setClsName('');
    setClsCode('');
    setClsCourse('');
    setClsTerm('');
    setClsSession('');
    setClsSchedule('');
    setClsInstructor('');
    setClsRoom('');
    setClsMeetingUrl('');
    setClsDescription('');
    setClsStatus('active');
    setClsError('');
    setClassModalOpen(true);
  };

  const openEditClassModal = (cls: Batch) => {
    setEditingClass(cls);
    setClsName(cls.name || '');
    setClsCode(cls.code || '');
    setClsCourse(cls.course || '');
    setClsTerm(cls.term || '');
    setClsSession(cls.session || '');
    setClsSchedule(cls.schedule || '');
    setClsInstructor(cls.instructorName || '');
    setClsRoom(cls.room || '');
    setClsMeetingUrl(cls.meetingUrl || '');
    setClsDescription(cls.description || '');
    setClsStatus(cls.status || 'active');
    setClsError('');
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim() || clsName.trim().length < 2) {
      setClsError('Please enter a class name (at least 2 characters).');
      return;
    }
    if (!clsCode.trim()) {
      setClsError('Please enter a short class code.');
      return;
    }
    if (!clsCourse.trim()) {
      setClsError('Please enter the course or subject name.');
      return;
    }

    const normalizedUrl = clsMeetingUrl.trim() ? normalizeUrl(clsMeetingUrl) : '';
    if (normalizedUrl && !isSafeExternalUrl(normalizedUrl)) {
      setClsError('Please enter a valid http/https meeting URL.');
      return;
    }

    setClsError('');
    setClsSaving(true);
    try {
      const slug = normalizeBatchSlug(clsName) || Date.now().toString(36);
      const id = editingClass?.id || `batch_${slug}_${Math.random().toString(36).slice(2, 5)}`;
      const payload: Batch = {
        id,
        name: clsName.trim().slice(0, 98),
        code: clsCode.trim().toUpperCase().slice(0, 28),
        course: clsCourse.trim().slice(0, 118),
        instructorName: clsInstructor.trim().slice(0, 98) || account?.displayName || 'Sir Tatheer',
        term: clsTerm.trim().slice(0, 58),
        ...(clsSession.trim() ? { session: clsSession.trim().slice(0, 78) } : {}),
        ...(clsSchedule.trim() ? { schedule: clsSchedule.trim().slice(0, 118) } : {}),
        ...(clsRoom.trim() ? { room: clsRoom.trim().slice(0, 118) } : {}),
        ...(normalizedUrl ? { meetingUrl: normalizedUrl.slice(0, 490) } : {}),
        ...(clsDescription.trim() ? { description: clsDescription.trim().slice(0, 790) } : {}),
        createdAt: editingClass?.createdAt || new Date().toISOString(),
        status: clsStatus,
      };
      await saveBatch(payload);
      setActiveClassId(payload.id);
      setClassModalOpen(false);
      setEditingClass(null);
    } catch (err) {
      setClsError(err instanceof Error ? err.message : 'Could not save class.');
    } finally {
      setClsSaving(false);
    }
  };

  const openCreateSessionModal = () => {
    setEditingSess(null);
    setSessTitle('');
    setSessType('lecture');
    setSessDescription('');
    setSessStart('');
    setSessEnd('');
    setSessMeetingUrl(focusedClass?.meetingUrl || '');
    setSessPresenterId('');
    setSessNotify(true);
    setSessError('');
    setSessModalOpen(true);
  };

  const openEditSessionModal = (sess: CampusSession) => {
    setEditingSess(sess);
    setSessTitle(sess.title || '');
    setSessType(sess.type);
    setSessDescription(sess.description || '');
    setSessStart(sess.startAt ? sess.startAt.slice(0, 16) : '');
    setSessEnd(sess.endAt ? sess.endAt.slice(0, 16) : '');
    setSessMeetingUrl(sess.meetingUrl || '');
    setSessPresenterId(sess.presenterStudentId || '');
    setSessNotify(false);
    setSessError('');
    setSessModalOpen(true);
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedClass) return;
    if (!sessTitle.trim()) {
      setSessError('Session title is required.');
      return;
    }
    if (!sessStart || !sessEnd) {
      setSessError('Start and end date/time are required.');
      return;
    }
    const startMs = new Date(sessStart).getTime();
    const endMs = new Date(sessEnd).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      setSessError('End time must be after start time.');
      return;
    }
    const cleanUrl = sessMeetingUrl.trim() ? normalizeUrl(sessMeetingUrl) : '';
    if (cleanUrl && !isSafeExternalUrl(cleanUrl)) {
      setSessError('Please provide a valid http/https meeting link.');
      return;
    }

    setSessError('');
    setSessSaving(true);
    try {
      const presenter = focusedStudents.find((s) => s.id === sessPresenterId);
      const next: CampusSession = {
        id: editingSess?.id || makeId('sess'),
        title: sessTitle.trim().slice(0, 175),
        description: sessDescription.trim().slice(0, 1450),
        type: sessType,
        batchId: focusedClass.id,
        batchName: focusedClass.name,
        startAt: new Date(sessStart).toISOString(),
        endAt: new Date(sessEnd).toISOString(),
        ...(cleanUrl ? { meetingUrl: cleanUrl.slice(0, 490) } : {}),
        resources: editingSess?.resources || [],
        ...(presenter
          ? { presenterStudentId: presenter.id, presenterStudentName: presenter.fullName }
          : {}),
        status: editingSess?.status || 'scheduled',
        createdBy: editingSess?.createdBy || account?.uid || 'teacher_root',
      };
      await saveSession(next, sessNotify && !editingSess);
      setSessModalOpen(false);
      setEditingSess(null);
    } catch (err) {
      setSessError(err instanceof Error ? err.message : 'Could not save session.');
    } finally {
      setSessSaving(false);
    }
  };

  const updateSessionStatus = async (sess: CampusSession, nextStatus: SessionStatus) => {
    await saveSession({ ...sess, status: nextStatus }, nextStatus === 'live');
  };

  const copyCode = async (cls: Batch) => {
    try {
      await navigator.clipboard.writeText(cls.code);
      setCopiedCodeId(cls.id);
      setTimeout(() => setCopiedCodeId((prev) => (prev === cls.id ? null : prev)), 2000);
      pushToast(`Copied class code ${cls.code}.`);
    } catch {
      pushToast(cls.code, 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
          Classes &amp; Cohorts
        </h2>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeClass && (
            <button
              type="button"
              onClick={() => setActiveClassId('all')}
              className={btnSecondaryClass}
            >
              Show All Classes
            </button>
          )}
          <button type="button" onClick={openCreateClassModal} className={btnEmeraldClass}>
            <Plus className="w-4 h-4" />
            <span>Add Class</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#DCE7F7] rounded-xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#526F99]">Total Classes</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F274A] tabular-nums">
              {globalSummary.totalClasses}
            </div>
            <div className="text-[10.5px] text-[#526F99]">{globalSummary.activeClasses} active cohorts</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#DCE7F7] rounded-xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#526F99]">Total Students</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#1D4ED8] tabular-nums">
              {globalSummary.totalStudents}
            </div>
            <div className="text-[10.5px] text-[#526F99]">Across all classes</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#DCE7F7] rounded-xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#526F99]">Upcoming Sessions</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F274A] tabular-nums">
              {globalSummary.upcomingSessions}
            </div>
            <div className="text-[10.5px] text-[#526F99]">
              {globalSummary.liveSessions > 0 ? `${globalSummary.liveSessions} live now` : 'Scheduled classes & labs'}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#DCE7F7] rounded-xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#526F99]">Active Filter</div>
            <div className="mt-1 font-display text-base font-bold text-[#1D4ED8] truncate max-w-[140px]">
              {activeClass ? activeClass.name : 'All Classes'}
            </div>
            <div className="text-[10.5px] text-[#526F99]">
              {activeClass ? 'Workspace scoped' : 'Showing combined data'}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4338CA] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SectionTabBar ariaLabel="Filter classes by status">
          <SectionTabButton
            active={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
            icon={BookOpen}
            label="All"
            count={batches.length}
          />
          <SectionTabButton
            active={statusFilter === 'active'}
            onClick={() => setStatusFilter('active')}
            icon={CheckCircle2}
            label="Active"
            count={batches.filter((b) => b.status === 'active').length}
          />
          <SectionTabButton
            active={statusFilter === 'archived'}
            onClick={() => setStatusFilter('archived')}
            icon={Archive}
            label="Archived"
            count={batches.filter((b) => b.status === 'archived').length}
          />
        </SectionTabBar>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={classSearch}
            onChange={(e) => setClassSearch(e.target.value)}
            placeholder="Search classes…"
            className="w-full pl-10 pr-4 py-2 text-xs bg-[#FFFFFF] border border-[#DCE7F7] rounded-full text-[#0F274A] placeholder:text-[#7D95B5] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 shadow-xs"
          />
        </div>
      </div>

      {/* Classes Cards Grid */}
      {filteredClasses.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={batches.length === 0 ? 'No classes added yet' : 'No matching classes'}
          description="Add your first class to organize students, assignments, forms, announcements, and class sessions separately."
          actionLabel="Add Class"
          onAction={openCreateClassModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredClasses.map((cls) => {
            const st = classStatsMap.get(cls.id) || {
              studentCount: 0,
              activeStudents: 0,
              assignmentCount: 0,
              pendingReviews: 0,
              openForms: 0,
              upcomingSessions: 0,
              avgScore: null,
            };
            const isSelected = activeClassId === cls.id;

            return (
              <div
                key={cls.id}
                onClick={() => {
                  setActiveClassId(cls.id);
                  setWorkspaceTab('overview');
                }}
                className={`group bg-white rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col justify-between shadow-xs ${
                  isSelected
                    ? 'border-[#1D4ED8] ring-2 ring-[#2563EB]/20 shadow-md'
                    : 'border-[#DCE7F7] hover:border-[#93C5FD]'
                }`}
              >
                <div className={`h-1.5 ${cls.status === 'archived' ? 'bg-[#94A3B8]' : isSelected ? 'bg-[#1D4ED8]' : 'bg-[#3B82F6]'}`} />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusBadge status={cls.status} />
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] font-mono text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> Selected
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void copyCode(cls);
                        }}
                        title="Copy Class Code"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] font-mono text-[10.5px] font-semibold text-[#1E3A6B] cursor-pointer"
                      >
                        <span>{cls.code}</span>
                        {copiedCodeId === cls.id ? (
                          <Check className="w-3 h-3 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-3 h-3 text-[#6B82A3]" />
                        )}
                      </button>
                    </div>

                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F274A] leading-snug">
                        {cls.name}
                      </h3>
                      <p className="text-xs font-medium text-[#1D4ED8] mt-0.5 truncate">
                        {cls.course}
                      </p>
                    </div>

                    <div className="space-y-1 text-[11.5px] text-[#476285]">
                      {(cls.session || cls.schedule) && (
                        <div className="flex items-center gap-1.5 truncate">
                          <CalendarClock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                          <span className="truncate">
                            {[cls.session, cls.schedule].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                      )}
                      {cls.room && (
                        <div className="flex items-center gap-1.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                          <span className="truncate">{cls.room}</span>
                        </div>
                      )}
                      <div className="text-[11px] text-[#526F99] truncate">
                        Instructor: <strong className="text-[#0F274A]">{cls.instructorName || 'Sir Tatheer'}</strong>
                        {cls.term ? ` · ${cls.term}` : ''}
                      </div>
                    </div>

                    {/* Class Live Mini-Stats */}
                    <div className="grid grid-cols-4 gap-1.5 pt-2">
                      <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5EEFA] text-center">
                        <div className="font-display text-sm font-bold text-[#0F274A] tabular-nums">
                          {st.studentCount}
                        </div>
                        <div className="text-[9.5px] text-[#526F99]">Students</div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5EEFA] text-center">
                        <div className="font-display text-sm font-bold text-[#0F274A] tabular-nums">
                          {st.assignmentCount}
                        </div>
                        <div className="text-[9.5px] text-[#526F99]">Tasks</div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5EEFA] text-center">
                        <div className={`font-display text-sm font-bold tabular-nums ${st.pendingReviews > 0 ? 'text-[#B45309]' : 'text-[#0F274A]'}`}>
                          {st.pendingReviews}
                        </div>
                        <div className="text-[9.5px] text-[#526F99]">Pending</div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5EEFA] text-center">
                        <div className="font-display text-sm font-bold text-[#1D4ED8] tabular-nums">
                          {st.upcomingSessions}
                        </div>
                        <div className="text-[9.5px] text-[#526F99]">Sessions</div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div
                    className="pt-3 border-t border-[#E5EEFA] flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveClassId(cls.id);
                        setWorkspaceTab('overview');
                      }}
                      className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                      }`}
                    >
                      {isSelected ? 'Active Workspace' : 'Open Class'}
                    </button>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEditClassModal(cls)}
                        aria-label={`Edit ${cls.name}`}
                        title="Edit Class"
                        className="p-1.5 rounded-lg text-[#526F99] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveBatch({
                            ...cls,
                            status: cls.status === 'active' ? 'archived' : 'active',
                          })
                        }
                        aria-label={cls.status === 'active' ? `Archive ${cls.name}` : `Activate ${cls.name}`}
                        title={cls.status === 'active' ? 'Archive Class' : 'Restore Active'}
                        className="p-1.5 rounded-lg text-[#526F99] hover:text-[#0F274A] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingClass(cls)}
                        aria-label={`Delete ${cls.name}`}
                        title="Delete Class"
                        className="p-1.5 rounded-lg text-[#526F99] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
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

      {/* Focused Selected Class Workspace */}
      {focusedClass && (
        <section className="bg-white border border-[#DCE7F7] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 bg-[#FFFFFF] border-b border-[#E5EEFA] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10.5px] uppercase tracking-wider font-bold text-[#1D4ED8]">
                  Selected Class Workspace
                </span>
                <span className="text-[#CBD5E1]">·</span>
                <span className="font-mono text-[10.5px] text-[#526F99]">{focusedClass.code}</span>
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F274A] truncate">
                {focusedClass.name} — {focusedClass.course}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {focusedClass.meetingUrl && isSafeExternalUrl(focusedClass.meetingUrl) && (
                <a
                  href={focusedClass.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnSecondaryClass}
                >
                  <Video className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Join Class Link</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={openCreateSessionModal}
                className={btnEmeraldClass}
              >
                <Plus className="w-4 h-4" />
                <span>Add Session</span>
              </button>
            </div>
          </div>

          {/* Workspace Sub-tabs */}
          <div className="px-5 pt-3 pb-1 border-b border-[#E5EEFA]">
            <SectionTabBar ariaLabel="Class workspace sections">
              <SectionTabButton
                active={workspaceTab === 'overview'}
                onClick={() => setWorkspaceTab('overview')}
                icon={BookOpen}
                label="Overview & Quick Actions"
              />
              <SectionTabButton
                active={workspaceTab === 'students'}
                onClick={() => setWorkspaceTab('students')}
                icon={Users}
                label="Students"
                count={focusedStudents.length}
              />
              <SectionTabButton
                active={workspaceTab === 'sessions'}
                onClick={() => setWorkspaceTab('sessions')}
                icon={CalendarClock}
                label="Sessions & Schedule"
                count={focusedSessions.length}
              />
            </SectionTabBar>
          </div>

          <div className="p-5">
            {workspaceTab === 'overview' && (
              <div className="space-y-5">
                {focusedClass.description && (
                  <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] text-xs text-[#39557D] leading-relaxed">
                    {focusedClass.description}
                  </div>
                )}

                {/* Quick Jump Actions (Scoped to This Class) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAddStudent()}
                    className="p-3.5 rounded-xl bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] hover:border-[#93C5FD] text-left transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-[#1D4ED8]" />
                    <div className="mt-2 text-xs font-bold text-[#0F274A]">Add Student</div>
                    <div className="text-[11px] text-[#526F99]">Enroll into this class</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('assignments')}
                    className="p-3.5 rounded-xl bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] hover:border-[#93C5FD] text-left transition-colors cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-[#1D4ED8]" />
                    <div className="mt-2 text-xs font-bold text-[#0F274A]">Manage Assignments</div>
                    <div className="text-[11px] text-[#526F99]">{focusedAssignments.length} active tasks</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('forms')}
                    className="p-3.5 rounded-xl bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] hover:border-[#93C5FD] text-left transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#4338CA]" />
                    <div className="mt-2 text-xs font-bold text-[#0F274A]">Class Forms</div>
                    <div className="text-[11px] text-[#526F99]">{focusedForms.length} forms &amp; sheets</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreateAnnouncement()}
                    className="p-3.5 rounded-xl bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] hover:border-[#93C5FD] text-left transition-colors cursor-pointer"
                  >
                    <Megaphone className="w-4 h-4 text-[#0284C7]" />
                    <div className="mt-2 text-xs font-bold text-[#0F274A]">Post Announcement</div>
                    <div className="text-[11px] text-[#526F99]">Notify {focusedClass.name}</div>
                  </button>
                </div>

                {/* Recent Assignments & Forms for this class */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="border border-[#E5EEFA] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 bg-[#FFFFFF] border-b border-[#E5EEFA] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F274A]">Recent Assignments</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('assignments')}
                        className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    </div>
                    <div className="divide-y divide-[#E5EEFA]">
                      {focusedAssignments.slice(0, 4).map((a) => (
                        <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0F274A] truncate">{a.title}</div>
                            <div className="text-[11px] text-[#526F99]">
                              Due {formatShortDate(a.deadlineAt)} · {a.batchName}
                            </div>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                      {focusedAssignments.length === 0 && (
                        <div className="p-6 text-center text-xs text-[#526F99]">
                          No assignments created for this class yet.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border border-[#E5EEFA] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 bg-[#FFFFFF] border-b border-[#E5EEFA] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F274A]">Class Forms</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('forms')}
                        className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Open Forms
                      </button>
                    </div>
                    <div className="divide-y divide-[#E5EEFA]">
                      {focusedForms.slice(0, 4).map((f) => (
                        <div key={f.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0F274A] truncate">{f.title}</div>
                            <div className="text-[11px] text-[#526F99]">
                              {f.isProjectProposalForm ? 'Assignment Form' : 'Other Form'} · {f.batchName}
                            </div>
                          </div>
                          <StatusBadge status={f.status} />
                        </div>
                      ))}
                      {focusedForms.length === 0 && (
                        <div className="p-6 text-center text-xs text-[#526F99]">
                          No forms linked to this class yet.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {workspaceTab === 'students' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      placeholder={`Search students in ${focusedClass.name}…`}
                      className={`${inputClass} pl-8 text-xs`}
                    />
                  </div>
                  <button type="button" onClick={onOpenAddStudent} className={btnEmeraldClass}>
                    <UserPlus className="w-4 h-4" />
                    Add Student
                  </button>
                </div>

                {focusedStudents.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title={`No students enrolled in ${focusedClass.name}`}
                    description="Add students and enter this class name as their Student Batch so they see this class's data automatically."
                    actionLabel="Add Student"
                    onAction={onOpenAddStudent}
                  />
                ) : (
                  <div className="border border-[#E5EEFA] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                            <th className="py-2.5 px-4">Student</th>
                            <th className="py-2.5 px-4">Roll ID</th>
                            <th className="py-2.5 px-4">Session</th>
                            <th className="py-2.5 px-4">Completion</th>
                            <th className="py-2.5 px-4">Avg Score</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5EEFA]">
                          {focusedStudents.map((stu) => {
                            const row = focusedAnalyticsMap.get(stu.id);
                            return (
                              <tr key={stu.id} className="hover:bg-[#F5F9FF]">
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2.5">
                                    <Avatar src={stu.avatarUrl} name={stu.fullName} size="sm" />
                                    <div>
                                      <div className="font-semibold text-[#0F274A]">{stu.fullName}</div>
                                      <div className="text-[11px] text-[#526F99]">{stu.email}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-mono text-[#0F274A]">{stu.studentId}</td>
                                <td className="py-3 px-4 text-[#476285]">{stu.session || focusedClass.session || '—'}</td>
                                <td className="py-3 px-4 font-mono font-semibold text-[#1D4ED8]">
                                  {row ? `${row.completionPct}%` : '0%'}
                                </td>
                                <td className="py-3 px-4 font-mono text-[#0F274A]">
                                  {row?.avgScorePct !== null && row?.avgScorePct !== undefined
                                    ? `${row.avgScorePct}%`
                                    : '—'}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <StatusBadge status={stu.status} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {workspaceTab === 'sessions' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#0F274A]">
                      Class Sessions &amp; Schedule
                    </h4>
                    <p className="text-xs text-[#526F99]">
                      Schedule lectures, labs, and live presentation sessions specifically for {focusedClass.name}.
                    </p>
                  </div>
                  <button type="button" onClick={openCreateSessionModal} className={btnEmeraldClass}>
                    <Plus className="w-4 h-4" />
                    Schedule Session
                  </button>
                </div>

                {focusedSessions.length === 0 ? (
                  <EmptyState
                    icon={Video}
                    title="No sessions scheduled yet"
                    description="Create a lecture, practical workshop, or live presentation session for this class."
                    actionLabel="Schedule Session"
                    onAction={openCreateSessionModal}
                  />
                ) : (
                  <div className="space-y-3">
                    {focusedSessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="p-4 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[#1D4ED8]">
                            <span>{sess.type.replace('_', ' ')}</span>
                            <span className="text-[#CBD5E1]">·</span>
                            <span className="text-[#526F99]">{formatDateTime(sess.startAt)}</span>
                          </div>
                          <h5 className="font-display text-sm font-bold text-[#0F274A] truncate">
                            {sess.title}
                          </h5>
                          {sess.description && (
                            <p className="text-xs text-[#476285] line-clamp-2">{sess.description}</p>
                          )}
                          {sess.presenterStudentName && (
                            <div className="text-[11px] font-semibold text-[#1E3A6B]">
                              Presenter: {sess.presenterStudentName}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <StatusBadge status={sess.status} />
                          {sess.meetingUrl && isSafeExternalUrl(sess.meetingUrl) && (
                            <a
                              href={sess.meetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={btnSecondaryClass}
                            >
                              <Video className="w-3.5 h-3.5 text-[#1D4ED8]" />
                              Link
                            </a>
                          )}
                          {sess.status !== 'live' && sess.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => void updateSessionStatus(sess, 'live')}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#DBEAFE] text-[#1D4ED8] hover:bg-[#BFDBFE] cursor-pointer"
                            >
                              Start Live
                            </button>
                          )}
                          {sess.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => void updateSessionStatus(sess, 'completed')}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#DCE7F7] text-[#0F274A] hover:bg-[#EFF6FF] cursor-pointer"
                            >
                              Complete
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditSessionModal(sess)}
                            aria-label={`Edit ${sess.title}`}
                            className="p-1.5 rounded-lg text-[#526F99] hover:text-[#1D4ED8] hover:bg-white cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteSession(sess.id)}
                            aria-label={`Delete ${sess.title}`}
                            className="p-1.5 rounded-lg text-[#526F99] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Create / Edit Class Modal (All create inputs blank) */}
      <Modal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title={editingClass ? `Edit Class: ${editingClass.name}` : 'Create New Class'}
        subtitle="Set up a class/cohort with its own isolated students, assignments, forms, announcements, and sessions."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveClass} className="space-y-4">
          {clsError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
              {clsError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="cls-name" className={labelClass}>
                Class Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="cls-name"
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder="e.g., Batch 6 Evening"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-code" className={labelClass}>
                Class Code <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="cls-code"
                value={clsCode}
                onChange={(e) => setClsCode(e.target.value)}
                placeholder="e.g., WMA-B6-EVE"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cls-course" className={labelClass}>
                Course / Program <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="cls-course"
                value={clsCourse}
                onChange={(e) => setClsCourse(e.target.value)}
                placeholder="e.g., Web & Mobile App Development"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-session" className={labelClass}>Session / Timing</label>
              <input
                id="cls-session"
                value={clsSession}
                onChange={(e) => setClsSession(e.target.value)}
                placeholder="e.g., Morning 9:00 AM – 12:00 PM"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-schedule" className={labelClass}>Class Days</label>
              <input
                id="cls-schedule"
                value={clsSchedule}
                onChange={(e) => setClsSchedule(e.target.value)}
                placeholder="e.g., Mon · Wed · Fri"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-instructor" className={labelClass}>Instructor Name</label>
              <input
                id="cls-instructor"
                value={clsInstructor}
                onChange={(e) => setClsInstructor(e.target.value)}
                placeholder="e.g., Sir Tatheer"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-term" className={labelClass}>Term / Year</label>
              <input
                id="cls-term"
                value={clsTerm}
                onChange={(e) => setClsTerm(e.target.value)}
                placeholder="e.g., 2026–2027"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-room" className={labelClass}>Room / Campus</label>
              <input
                id="cls-room"
                value={clsRoom}
                onChange={(e) => setClsRoom(e.target.value)}
                placeholder="e.g., Lab 2, Main Campus"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="cls-status" className={labelClass}>Status</label>
              <select
                id="cls-status"
                value={clsStatus}
                onChange={(e) => setClsStatus(e.target.value as Batch['status'])}
                className={inputClass}
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cls-url" className={labelClass}>Online Class / Meeting Link (Optional)</label>
              <input
                id="cls-url"
                value={clsMeetingUrl}
                onChange={(e) => setClsMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/..."
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cls-desc" className={labelClass}>Description / Syllabus Notes</label>
              <textarea
                id="cls-desc"
                rows={2}
                value={clsDescription}
                onChange={(e) => setClsDescription(e.target.value)}
                placeholder="Brief overview of what this class covers…"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5EEFA]">
            <button type="button" onClick={() => setClassModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={clsSaving} className={btnEmeraldClass}>
              {clsSaving ? 'Saving…' : editingClass ? 'Save Changes' : 'Create Class'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Schedule / Edit Session Modal (All create inputs blank) */}
      <Modal
        open={sessModalOpen}
        onClose={() => setSessModalOpen(false)}
        title={editingSess ? `Edit Session: ${editingSess.title}` : `Schedule Session — ${focusedClass?.name || ''}`}
        subtitle="Students in this class will see this session and its meeting link directly on their portal."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          {sessError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
              {sessError}
            </div>
          )}

          <div>
            <label htmlFor="sess-title" className={labelClass}>
              Session Title <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="sess-title"
              value={sessTitle}
              onChange={(e) => setSessTitle(e.target.value)}
              placeholder="e.g., React State & Firebase Live Lab"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sess-type" className={labelClass}>Session Type</label>
              <select
                id="sess-type"
                value={sessType}
                onChange={(e) => setSessType(e.target.value as SessionType)}
                className={inputClass}
              >
                {SESSION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sess-presenter" className={labelClass}>Presenter Student (Optional)</label>
              <select
                id="sess-presenter"
                value={sessPresenterId}
                onChange={(e) => setSessPresenterId(e.target.value)}
                className={inputClass}
              >
                <option value="">Instructor-led</option>
                {focusedStudents.map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sess-start" className={labelClass}>
                Start Date &amp; Time <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="sess-start"
                type="datetime-local"
                value={sessStart}
                onChange={(e) => setSessStart(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="sess-end" className={labelClass}>
                End Date &amp; Time <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="sess-end"
                type="datetime-local"
                value={sessEnd}
                onChange={(e) => setSessEnd(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="sess-url" className={labelClass}>Meeting Link (Optional)</label>
            <input
              id="sess-url"
              value={sessMeetingUrl}
              onChange={(e) => setSessMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/..."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="sess-desc" className={labelClass}>Notes / Agenda</label>
            <textarea
              id="sess-desc"
              rows={2}
              value={sessDescription}
              onChange={(e) => setSessDescription(e.target.value)}
              placeholder="Key topics or preparation instructions…"
              className={inputClass}
            />
          </div>

          {!editingSess && (
            <label className="flex items-center gap-2 text-xs text-[#1E3A6B] cursor-pointer">
              <input
                type="checkbox"
                checked={sessNotify}
                onChange={(e) => setSessNotify(e.target.checked)}
                className="accent-[#1D4ED8] w-4 h-4"
              />
              <span>Notify students when scheduled</span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5EEFA]">
            <button type="button" onClick={() => setSessModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" disabled={sessSaving} className={btnEmeraldClass}>
              {sessSaving ? 'Saving…' : editingSess ? 'Update Session' : 'Schedule Session'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Class Confirmation Modal */}
      <Modal
        open={Boolean(deletingClass)}
        onClose={() => setDeletingClass(null)}
        title="Delete Class?"
        subtitle={
          deletingClass
            ? `Remove "${deletingClass.name}" from the classes list. Enrolled student records and submissions remain safely stored.`
            : ''
        }
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => setDeletingClass(null)} className={btnSecondaryClass}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (deletingClass) {
                void deleteBatch(deletingClass.id, { skipConfirm: true });
                setDeletingClass(null);
              }
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer"
          >
            Delete Class
          </button>
        </div>
      </Modal>
    </div>
  );
}
