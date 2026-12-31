import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Eye,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import { downloadCsv, formatShortDate, matchesClassScope, parseCsvStudents } from '../../utils/academicLogic';
import { fileToCompressedDataUrl } from '../../utils/imageUpload';
import type { StudentProfile } from '../../types/academic';
import {
  Avatar,
  btnEmeraldClass,
  btnSecondaryClass,
  EmptyState,
  ImageLightbox,
  inputClass,
  labelClass,
  Modal,
  SlideDrawer,
  StatusBadge,
} from '../ui/Primitives';
import { AddStudentPage } from './AddStudentPage';

const PAGE_SIZE = 10;

export function TeacherStudents({
  globalSearch,
  openAddStudent,
  onOpenAddStudent,
  onCloseAddStudent,
}: {
  globalSearch: string;
  openAddStudent: boolean;
  onOpenAddStudent: () => void;
  onCloseAddStudent: () => void;
}) {
  const {
    students,
    batches,
    activeClass,
    assignments,
    submissions,
    formResponses,
    saveStudent,
    bulkUpdateStudents,
    bulkDeleteStudents,
    importStudentsBatch,
    deleteStudent,
    pushToast,
  } = useCampus();

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState(activeClass?.name || 'all');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setBatchFilter(activeClass?.name || 'all');
    setPage(1);
  }, [activeClass?.id, activeClass?.name]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBatchId, setBulkBatchId] = useState(batches[0]?.id || 'batch_wma_12');
  const [bulkStatus, setBulkStatus] = useState<StudentProfile['status']>('active');

  const [editing, setEditing] = useState<StudentProfile | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [viewing, setViewing] = useState<StudentProfile | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{
    src?: string;
    name: string;
    subtitle?: string;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Edit Student Form state
  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [email, setEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [batchName, setBatchName] = useState('');
  const [session, setSession] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [status, setStatus] = useState<StudentProfile['status']>('active');
  const [error, setError] = useState('');

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const availableBatchOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of batches) {
      if (b.name?.trim()) map.set(b.name.trim().toLowerCase(), b.name.trim());
    }
    for (const s of students) {
      if (s.batchName?.trim()) map.set(s.batchName.trim().toLowerCase(), s.batchName.trim());
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [batches, students]);

  const availableSessionOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students) {
      if (s.session?.trim()) map.set(s.session.trim().toLowerCase(), s.session.trim());
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const filtered = useMemo(
    () =>
      students.filter((s) => {
        if (batchFilter !== 'all') {
          const matchedBatch = batches.find(
            (b) => b.id === batchFilter || b.name.trim().toLowerCase() === batchFilter.trim().toLowerCase()
          );
          if (
            !matchesClassScope(
              s,
              { id: matchedBatch?.id || batchFilter, name: matchedBatch?.name || batchFilter },
              { includeGlobal: false }
            )
          ) {
            return false;
          }
        }
        if (sessionFilter !== 'all' && (s.session || '').toLowerCase() !== sessionFilter.toLowerCase()) {
          return false;
        }
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (effectiveSearch) {
          const hay = `${s.fullName} ${s.fatherName || ''} ${s.email} ${s.studentId} ${s.batchName} ${s.whatsapp}`.toLowerCase();
          if (!hay.includes(effectiveSearch)) return false;
        }
        return true;
      }),
    [batches, students, batchFilter, sessionFilter, statusFilter, effectiveSearch]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allOnPageSelected = paged.length > 0 && paged.every((s) => selectedSet.has(s.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectPage = () => {
    if (allOnPageSelected) {
      const pageIds = new Set(paged.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const next = new Set(selectedIds);
      for (const s of paged) next.add(s.id);
      setSelectedIds(Array.from(next));
    }
  };

  const openModalFor = (stu?: StudentProfile) => {
    if (!stu) {
      onOpenAddStudent();
      return;
    }
    setEditing(stu);
    setFullName(stu.fullName || '');
    setFatherName(stu.fatherName || '');
    setEmail(stu.email || '');
    setStudentId(stu.studentId || '');
    setWhatsapp(stu.whatsapp || '');
    setBatchName(stu.batchName || '');
    setSession(stu.session || '');
    setCity(stu.city || '');
    setAddress(stu.address || '');
    setAvatarUrl(stu.avatarUrl || '');
    setStatus(stu.status || 'active');
    setError('');
    setEditModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 480, 0.8);
      setAvatarUrl(dataUrl);
    } catch {
      pushToast('Could not read that image.', 'error');
    }
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !email.includes('@')) {
      setError('Valid full name and email address are required.');
      return;
    }
    const cleanBatchName = batchName.trim();
    if (!cleanBatchName) {
      setError('Please enter the student batch.');
      return;
    }
    const batch = batches.find((b) => b.name.trim().toLowerCase() === cleanBatchName.toLowerCase());
    const slug = cleanBatchName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const next: StudentProfile = {
      id: editing?.id || makeId('stu'),
      uid: editing?.uid,
      studentId: studentId.trim().toUpperCase(),
      fullName: fullName.trim(),
      fatherName: fatherName.trim() || undefined,
      email: email.trim().toLowerCase(),
      whatsapp: whatsapp.trim(),
      course: batch?.course || editing?.course || 'Web & Mobile App Development',
      batchId: batch?.id || `batch_${slug || 'custom'}`,
      batchName: cleanBatchName,
      batchNumber: cleanBatchName.match(/\d+/)?.[0] || batch?.code.match(/\d+/)?.[0] || '',
      session: session.trim() || undefined,
      city: city.trim(),
      address: address.trim(),
      gender: editing?.gender,
      bio: editing?.bio,
      avatarUrl: avatarUrl.trim() || editing?.avatarUrl,
      status,
      profileCompleted: editing?.profileCompleted ?? true,
      enrolledAt: editing?.enrolledAt || new Date().toISOString(),
    };
    await saveStudent(next, !editing);
    setEditModalOpen(false);
    setEditing(null);
  };

  const handleExport = (onlySelected = false) => {
    const rowsToExport = onlySelected ? students.filter((s) => selectedSet.has(s.id)) : filtered;
    downloadCsv(
      'smit-edu-students.csv',
      ['Student ID', 'Full Name', 'Father Name', 'Email', 'Course', 'Batch', 'Session', 'WhatsApp', 'Address', 'City', 'Status'],
      rowsToExport.map((s) => [s.studentId, s.fullName, s.fatherName || '', s.email, s.course, s.batchName, s.session || '', s.whatsapp, s.address || '', s.city || '', s.status])
    );
    pushToast(`Exported ${rowsToExport.length} student records.`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvStudents(text);
    if (parsed.length === 0) {
      pushToast('No valid rows found. Include Full Name and Email columns.', 'error');
      e.target.value = '';
      return;
    }
    const records: StudentProfile[] = parsed.map((p) => {
      const matchedBatch = batches.find((b) => b.name.toLowerCase() === p.batchName.toLowerCase()) || batches[0];
      return {
        id: makeId('stu'),
        studentId: p.studentId,
        fullName: p.fullName,
        email: p.email,
        whatsapp: p.whatsapp,
        course: p.course || matchedBatch?.course || 'Web & Mobile App Development',
        batchId: matchedBatch?.id || 'batch_wma_12',
        batchName: matchedBatch?.name || p.batchName,
        batchNumber: p.batchNumber,
        city: p.city,
        status: 'active',
        profileCompleted: true,
        enrolledAt: new Date().toISOString(),
      };
    });
    await importStudentsBatch(records);
    e.target.value = '';
  };

  const assignmentMaxMarksMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments) map.set(a.id, a.maxMarks || 100);
    return map;
  }, [assignments]);

  const studentStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        expected: number;
        rate: number;
        avgMarksPct: number | null;
        subs: typeof submissions;
        assigned: typeof assignments;
        formsCount: number;
      }
    >();
    const publishedAssignments = assignments.filter((a) => a.status === 'published');

    for (const stu of students) {
      const stuEmail = stu.email.toLowerCase();
      const stuSubs = submissions.filter(
        (sub) => sub.studentId === stu.id || (stu.uid && sub.studentUid === stu.uid)
      );
      const stuAssigns = publishedAssignments.filter((a) =>
        a.targetStudentIds?.length > 0
          ? a.targetStudentIds.includes(stu.id)
          : matchesClassScope(a, { id: stu.batchId, name: stu.batchName }, { includeGlobal: true })
      );
      const submittedAssignIds = new Set(stuSubs.map((s) => s.assignmentId));
      const rate =
        stuAssigns.length > 0
          ? Math.min(100, Math.round((submittedAssignIds.size / stuAssigns.length) * 100))
          : 0;
      const graded = stuSubs.filter((s) => typeof s.marks === 'number');
      const avgMarksPct =
        graded.length > 0
          ? Math.round(
              graded.reduce((acc, s) => {
                const max = assignmentMaxMarksMap.get(s.assignmentId) || 100;
                return acc + Math.min(100, Math.round(((s.marks ?? 0) / max) * 100));
              }, 0) / graded.length
            )
          : null;
      const stuFormsCount = formResponses.reduce(
        (cnt, r) =>
          r.studentId === stu.id ||
          r.respondentEmail.toLowerCase() === stuEmail ||
          (stu.uid && r.respondentUid === stu.uid)
            ? cnt + 1
            : cnt,
        0
      );
      map.set(stu.id, {
        count: stuSubs.length,
        expected: stuAssigns.length,
        rate,
        avgMarksPct,
        subs: stuSubs,
        assigned: stuAssigns,
        formsCount: stuFormsCount,
      });
    }
    return map;
  }, [students, assignments, submissions, formResponses, assignmentMaxMarksMap]);

  const getStudentStats = (stu: StudentProfile) =>
    studentStatsMap.get(stu.id) || {
      count: 0,
      expected: 0,
      rate: 0,
      avgMarksPct: null,
      subs: [],
      assigned: [],
      formsCount: 0,
    };

  const cohortSummary = useMemo(() => {
    const scopeList = filtered;
    const activeCount = scopeList.filter((s) => s.status === 'active').length;
    const graduatedCount = scopeList.filter((s) => s.status === 'graduated').length;

    let rateSum = 0;
    let studentsWithAssigned = 0;
    for (const stu of scopeList) {
      const stuAssigns = assignments.filter(
        (a) =>
          a.status === 'published' &&
          (a.targetStudentIds?.length > 0
            ? a.targetStudentIds.includes(stu.id)
            : matchesClassScope(
                a,
                { id: stu.batchId, name: stu.batchName },
                { includeGlobal: true }
              ))
      );
      if (stuAssigns.length > 0) {
        studentsWithAssigned += 1;
        const assignedSet = new Set(stuAssigns.map((a) => a.id));
        const stuSubmittedSet = new Set(
          submissions
            .filter(
              (sub) =>
                assignedSet.has(sub.assignmentId) &&
                (sub.studentId === stu.id || (stu.uid && sub.studentUid === stu.uid))
            )
            .map((sub) => sub.assignmentId)
        );
        rateSum += Math.min(100, Math.round((stuSubmittedSet.size / stuAssigns.length) * 100));
      }
    }

    const avgRate = studentsWithAssigned > 0 ? Math.round(rateSum / studentsWithAssigned) : 0;
    return {
      total: scopeList.length,
      active: activeCount,
      graduated: graduatedCount,
      avgRate,
    };
  }, [filtered, submissions, assignments]);

  const handleBulkBatchApply = async () => {
    const b = batches.find((x) => x.id === bulkBatchId);
    if (!b || selectedIds.length === 0) return;
    await bulkUpdateStudents(selectedIds, {
      batchId: b.id,
      batchName: b.name,
      course: b.course,
    });
    setSelectedIds([]);
  };

  const handleBulkStatusApply = async () => {
    if (selectedIds.length === 0) return;
    await bulkUpdateStudents(selectedIds, { status: bulkStatus });
    setSelectedIds([]);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    await bulkDeleteStudents(selectedIds);
    setSelectedIds([]);
  };

  if (openAddStudent) {
    return (
      <AddStudentPage
        onCancel={onCloseAddStudent}
        onCreated={onCloseAddStudent}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Classic Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
            Student Directory &amp; Management
          </h2>
          <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[10.5px] font-semibold text-[#1D4ED8] tabular-nums">
            {filtered.length}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={handleImportFile} className="hidden" />
          <button type="button" onClick={() => fileRef.current?.click()} className={btnSecondaryClass}>
            <Upload className="w-4 h-4" />
            Import CSV
          </button>
          <button type="button" onClick={() => handleExport(false)} className={btnSecondaryClass}>
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button type="button" onClick={() => openModalFor()} className={btnEmeraldClass}>
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Cohort Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DCE7F7] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5EEFA] shadow-xs">
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Enrolled Roster</div>
          <div className="mt-1 font-display text-xl font-bold text-[#0F274A] tabular-nums">
            {cohortSummary.total}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Active Students</div>
          <div className="mt-1 font-display text-xl font-bold text-[#1D4ED8] tabular-nums">
            {cohortSummary.active}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Graduated</div>
          <div className="mt-1 font-display text-xl font-bold text-[#15803D] tabular-nums">
            {cohortSummary.graduated}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Avg Completion Rate</div>
          <div className="mt-1 font-display text-xl font-bold text-[#0284C7] tabular-nums">
            {cohortSummary.avgRate}%
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search students..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg placeholder:text-[#7D95B5] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-colors"
          />
        </div>
        <select
          aria-label="Filter students by batch"
          value={batchFilter}
          onChange={(e) => {
            setBatchFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] shrink-0 cursor-pointer"
        >
          <option value="all">All Batches</option>
          {availableBatchOptions.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <select
          aria-label="Filter students by session"
          value={sessionFilter}
          onChange={(e) => {
            setSessionFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] shrink-0 cursor-pointer"
        >
          <option value="all">All Sessions</option>
          {availableSessionOptions.map((sess) => (
            <option key={sess} value={sess}>{sess}</option>
          ))}
        </select>
        <select
          aria-label="Filter students by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] shrink-0 cursor-pointer"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="graduated">Graduated</option>
        </select>
      </div>

      {/* Multi-Select Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F274A]">
            <CheckSquare className="w-4 h-4 text-[#1D4ED8]" />
            <span className="tabular-nums">{selectedIds.length} student{selectedIds.length === 1 ? '' : 's'} selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Bulk target batch"
                value={bulkBatchId}
                onChange={(e) => setBulkBatchId(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#C7D7EE] rounded-lg text-[#0F274A]"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleBulkBatchApply()}
                className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#C7D7EE] text-[#0F274A] hover:bg-[#DBEAFE] rounded-lg cursor-pointer"
              >
                Move Batch
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Bulk target status"
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as StudentProfile['status'])}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#C7D7EE] rounded-lg text-[#0F274A]"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
              </select>
              <button
                type="button"
                onClick={() => void handleBulkStatusApply()}
                className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#C7D7EE] text-[#0F274A] hover:bg-[#DBEAFE] rounded-lg cursor-pointer"
              >
                Apply Status
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleExport(true)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#C7D7EE] text-[#0F274A] hover:bg-[#DBEAFE] rounded-lg cursor-pointer"
            >
              Export Selected
            </button>
            <button
              type="button"
              onClick={() => void handleBulkDelete()}
              className="px-2.5 py-1.5 text-xs font-semibold bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA] rounded-lg cursor-pointer"
            >
              Delete Selected
            </button>
          </div>
        </div>
      )}

      {paged.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students found"
          description="Add a student manually or import a CSV roster to begin managing assignments."
          actionLabel="Add Student"
          onAction={() => openModalFor()}
        />
      ) : (
        <>
          {/* Desktop Table (Zero Horizontal Overflow) */}
          <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[11px] font-semibold text-[#526F99]">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all students on page"
                      checked={allOnPageSelected}
                      onChange={toggleSelectPage}
                      className="accent-[#1D4ED8] w-3.5 h-3.5 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">ID &amp; Batch</th>
                  <th className="py-3 px-3">WhatsApp</th>
                  <th className="py-3 px-3">Work &amp; Avg</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EEFA] text-sm">
                {paged.map((s) => {
                  const st = getStudentStats(s);
                  const checked = selectedSet.has(s.id);
                  return (
                    <tr
                      key={s.id}
                      className={`transition-colors ${checked ? 'bg-[#EFF6FF]/65' : 'hover:bg-[#F5F9FF]'}`}
                    >
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Select ${s.fullName}`}
                          checked={checked}
                          onChange={() => toggleSelect(s.id)}
                          className="accent-[#1D4ED8] w-3.5 h-3.5 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            src={s.avatarUrl}
                            name={s.fullName}
                            size="sm"
                            onClick={() =>
                              setPreviewPhoto({
                                src: s.avatarUrl,
                                name: s.fullName,
                                subtitle: `${s.studentId} · ${s.batchName}`,
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={() => setViewing(s)}
                            className="min-w-0 text-left hover:text-[#1D4ED8] cursor-pointer"
                          >
                            <div className="font-semibold text-[#0F274A] truncate">{s.fullName}</div>
                            <div className="text-xs text-[#526F99] truncate">
                              {s.email} {s.fatherName ? `· S/O ${s.fatherName}` : ''}
                            </div>
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-mono font-semibold text-[#0F274A]">{s.studentId}</div>
                        <div className="text-[#526F99]">{s.batchName}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-[#476285] whitespace-nowrap">
                        {s.whatsapp}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums">
                        <div className="text-[#0F274A] font-semibold">
                          {st.count}/{st.expected} ({st.rate}%)
                        </div>
                        <div className="text-[#1D4ED8]">
                          Avg: {st.avgMarksPct !== null ? `${st.avgMarksPct}%` : '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Change status for ${s.fullName}`}
                          value={s.status}
                          onChange={(e) =>
                            void saveStudent(
                              { ...s, status: e.target.value as StudentProfile['status'] },
                              false
                            )
                          }
                          className="text-xs font-semibold px-2 py-1 rounded-md border border-[#C7D7EE] bg-white text-[#0F274A] cursor-pointer"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="graduated">Graduated</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(s)}
                            aria-label={`View ${s.fullName}`}
                            className="p-1.5 rounded-lg text-[#526F99] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openModalFor(s)}
                            aria-label={`Edit ${s.fullName}`}
                            className="p-1.5 rounded-lg text-[#526F99] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteStudent(s.id)}
                            aria-label={`Delete ${s.fullName}`}
                            className="p-1.5 rounded-lg text-[#526F99] hover:text-[#DC2626] hover:bg-[#FEE2E2]/50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[#E5EEFA] flex items-center justify-between text-xs text-[#526F99]">
                <span className="tabular-nums">Page {safePage} of {totalPages}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded border border-[#C7D7EE] disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded border border-[#C7D7EE] disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Responsive Card List */}
          <div className="md:hidden space-y-3">
            {paged.map((s) => {
              const st = getStudentStats(s);
              return (
                <div key={s.id} className="bg-white border border-[#DCE7F7] rounded-xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        aria-label={`Select ${s.fullName}`}
                        checked={selectedSet.has(s.id)}
                        onChange={() => toggleSelect(s.id)}
                        className="accent-[#1D4ED8] w-4 h-4 shrink-0"
                      />
                      <Avatar
                        src={s.avatarUrl}
                        name={s.fullName}
                        size="sm"
                        onClick={() =>
                          setPreviewPhoto({
                            src: s.avatarUrl,
                            name: s.fullName,
                            subtitle: `${s.studentId} · ${s.batchName}`,
                          })
                        }
                      />
                      <button type="button" onClick={() => setViewing(s)} className="min-w-0 text-left">
                        <div className="font-semibold text-sm text-[#0F274A] truncate">{s.fullName}</div>
                        <div className="text-xs font-mono text-[#526F99] truncate">{s.studentId} · {s.batchName}</div>
                      </button>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-[#FFFFFF] border border-[#E5EEFA] rounded-lg p-2.5">
                    <div>
                      <span className="text-[#526F99]">Completion:</span>{' '}
                      <strong className="font-mono text-[#0F274A]">{st.rate}%</strong>
                    </div>
                    <div>
                      <span className="text-[#526F99]">Avg Score:</span>{' '}
                      <strong className="font-mono text-[#1D4ED8]">
                        {st.avgMarksPct !== null ? `${st.avgMarksPct}%` : '—'}
                      </strong>
                    </div>
                    <div className="col-span-2 text-[#476285] truncate">
                      {s.email} · {s.whatsapp}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewing(s)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => openModalFor(s)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#0F274A] bg-white border border-[#C7D7EE] rounded-lg"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteStudent(s.id)}
                      aria-label={`Delete ${s.fullName}`}
                      className="p-1.5 rounded-lg text-[#DC2626] bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-[#526F99] pt-1">
                <span>Page {safePage} of {totalPages}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded border border-[#C7D7EE] bg-white disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded border border-[#C7D7EE] bg-white disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Edit Student Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setEditing(null);
        }}
        title="Edit Student"
        subtitle="Update student record, photo, status, session, and batch enrollment."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="p-3 rounded-lg bg-[#FEE2E2] text-sm text-[#991B1B]">{error}</div>}

          <div className="flex items-center gap-4 pb-3 border-b border-[#E5EEFA]">
            <Avatar src={avatarUrl} name={fullName || 'Student'} size="lg" />
            <label className={`${btnSecondaryClass} cursor-pointer`}>
              <ImagePlus className="w-4 h-4 text-[#1D4ED8]" />
              <span>Upload Student Photo</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="st-name" className={labelClass}>Full Name *</label>
              <input id="st-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="st-fname" className={labelClass}>Father Name</label>
              <input id="st-fname" value={fatherName} onChange={(e) => setFatherName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="st-email" className={labelClass}>Email Address *</label>
              <input id="st-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="st-id" className={labelClass}>Student ID</label>
              <input id="st-id" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="e.g., SMIT-WMA-1201" className={`${inputClass} font-mono`} />
            </div>
            <div>
              <label htmlFor="st-wa" className={labelClass}>WhatsApp Number</label>
              <input id="st-wa" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="e.g., +92 300 1234567" className={inputClass} />
            </div>
            <div>
              <label htmlFor="st-batch" className={labelClass}>Assigned Batch *</label>
              <input
                id="st-batch"
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g., Batch 5"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="st-status" className={labelClass}>Status</label>
              <select id="st-status" value={status} onChange={(e) => setStatus(e.target.value as StudentProfile['status'])} className={inputClass}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
              </select>
            </div>
            <div>
              <label htmlFor="st-session" className={labelClass}>Session</label>
              <input id="st-session" value={session} onChange={(e) => setSession(e.target.value)} placeholder="e.g., 2026–2027 · Morning" className={inputClass} />
            </div>
            <div>
              <label htmlFor="st-city" className={labelClass}>City</label>
              <input id="st-city" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="st-address" className={labelClass}>Address</label>
              <input id="st-address" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} placeholder="Street, Block, Area" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5EEFA]">
            <button
              type="button"
              onClick={() => {
                setEditModalOpen(false);
                setEditing(null);
              }}
              className={btnSecondaryClass}
            >
              Cancel
            </button>
            <button type="submit" className={btnEmeraldClass}>Save Changes</button>
          </div>
        </form>
      </Modal>

      {/* Rich Student Profile & Assignment Checklist Drawer */}
      <SlideDrawer
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.fullName || 'Student Profile'}
        subtitle={viewing ? `${viewing.studentId} · ${viewing.batchName}` : ''}
      >
        {viewing && (() => {
          const st = getStudentStats(viewing);
          return (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5EEFA]">
                <div className="flex items-center gap-4 min-w-0">
                  <Avatar
                    src={viewing.avatarUrl}
                    name={viewing.fullName}
                    size="xl"
                    onClick={() =>
                      setPreviewPhoto({
                        src: viewing.avatarUrl,
                        name: viewing.fullName,
                        subtitle: `${viewing.studentId} · ${viewing.batchName}`,
                      })
                    }
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-[#0F274A] truncate">{viewing.fullName}</h3>
                      <StatusBadge status={viewing.status} />
                    </div>
                    {viewing.fatherName && (
                      <p className="text-xs text-[#476285]">S/O {viewing.fatherName}</p>
                    )}
                    <p className="text-xs text-[#526F99] mt-0.5">{viewing.email} · {viewing.whatsapp}</p>
                    <p className="text-xs text-[#1D4ED8] font-medium mt-1">
                      {[viewing.course, viewing.session].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const stu = viewing;
                      setViewing(null);
                      openModalFor(stu);
                    }}
                    className={btnSecondaryClass}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-lg bg-[#FFFFFF] border border-[#DCE7F7]">
                  <div className="font-display text-xl font-bold text-[#0F274A] tabular-nums">{st.count}/{st.expected}</div>
                  <div className="text-[11px] text-[#526F99]">Submitted</div>
                </div>
                <div className="p-3 rounded-lg bg-[#FFFFFF] border border-[#DCE7F7]">
                  <div className="font-display text-xl font-bold text-[#1D4ED8] tabular-nums">{st.rate}%</div>
                  <div className="text-[11px] text-[#526F99]">Completion</div>
                </div>
                <div className="p-3 rounded-lg bg-[#FFFFFF] border border-[#DCE7F7]">
                  <div className="font-display text-xl font-bold text-[#15803D] tabular-nums">
                    {st.avgMarksPct !== null ? `${st.avgMarksPct}%` : '—'}
                  </div>
                  <div className="text-[11px] text-[#526F99]">Avg Score</div>
                </div>
                <div className="p-3 rounded-lg bg-[#FFFFFF] border border-[#DCE7F7]">
                  <div className="font-display text-xl font-bold text-[#0F274A] tabular-nums">{st.formsCount}</div>
                  <div className="text-[11px] text-[#526F99]">Forms Filled</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-[#526F99] mb-2.5">Assigned Work Checklist</h4>
                <div className="space-y-2">
                  {st.assigned.map((asgn) => {
                    const sub = st.subs.find((s) => s.assignmentId === asgn.id);
                    const pastDue = new Date(asgn.deadlineAt).getTime() < Date.now();
                    return (
                      <div key={asgn.id} className="p-3 rounded-lg border border-[#DCE7F7] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#0F274A] truncate">{asgn.title}</div>
                          <div className="text-xs text-[#526F99]">
                            Due {formatShortDate(asgn.deadlineAt)}
                            {sub && typeof sub.marks === 'number' ? ` · ${sub.marks}/${asgn.maxMarks}` : ''}
                          </div>
                        </div>
                        <StatusBadge
                          status={sub ? sub.evaluationStatus : pastDue ? 'overdue' : 'pending'}
                          labelOverride={sub ? undefined : pastDue ? 'Missing' : 'Pending'}
                        />
                      </div>
                    );
                  })}
                  {st.assigned.length === 0 && (
                    <p className="text-xs text-[#526F99]">No published assignments scoped to this student yet.</p>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </SlideDrawer>

      {/* Full-size Photo Lightbox */}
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
