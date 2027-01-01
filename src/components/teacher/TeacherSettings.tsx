import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Database,
  Download,
  Globe,
  HardDriveDownload,
  History,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { makeId, useCampus } from '../../context/CampusContext';
import type { LatePolicy } from '../../types/academic';
import { formatDateTime, matchesClassScope } from '../../utils/academicLogic';
import { MAX_BACKUP_JSON_BYTES, parseAndValidateAdminBackup } from '../../utils/backupLogic';
import {
  btnEmeraldClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
  Modal,
  PillSelect,
} from '../ui/Primitives';

export function TeacherSettings() {
  const {
    settings,
    saveSettings,
    batches,
    saveBatch,
    deleteBatch,
    students,
    mode,
    seedSampleData,
    resetPreviewData,
    account,
    adminAutoBackups,
    triggerAdminAutoBackupNow,
    downloadAdminBackup,
    restoreAdminBackup,
    clearAllCampusData,
    requestConfirm,
    pushToast,
  } = useCampus();

  const [campusName, setCampusName] = useState(settings.campusName);
  const [academicTerm, setAcademicTerm] = useState(settings.academicTerm);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [defaultLatePolicy, setDefaultLatePolicy] = useState<LatePolicy>(settings.defaultLatePolicy);
  const [defaultMaxFileMb, setDefaultMaxFileMb] = useState(settings.defaultMaxFileMb);
  const [autoNotifyStudents, setAutoNotifyStudents] = useState(settings.autoNotifyStudents ?? true);
  const [defaultAllowResubmission, setDefaultAllowResubmission] = useState(
    settings.defaultAllowResubmission ?? true
  );
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(settings.autoBackupEnabled ?? true);
  const [portalNotice, setPortalNotice] = useState(settings.portalNotice || '');
  const [saving, setSaving] = useState(false);

  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchCode, setNewBatchCode] = useState('');
  const [newBatchCourse, setNewBatchCourse] = useState('');

  const [restoringBackup, setRestoringBackup] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [clearingAll, setClearingAll] = useState(false);

  useEffect(() => {
    setCampusName(settings.campusName);
    setAcademicTerm(settings.academicTerm);
    setTimezone(settings.timezone);
    setDefaultLatePolicy(settings.defaultLatePolicy);
    setDefaultMaxFileMb(settings.defaultMaxFileMb);
    setAutoNotifyStudents(settings.autoNotifyStudents ?? true);
    setDefaultAllowResubmission(settings.defaultAllowResubmission ?? true);
    setAutoBackupEnabled(settings.autoBackupEnabled ?? true);
    setPortalNotice(settings.portalNotice || '');
  }, [settings]);

  const batchStudentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const batch of batches) {
      const count = students.filter((s) =>
        matchesClassScope(s, { id: batch.id, name: batch.name }, { includeGlobal: false })
      ).length;
      map.set(batch.id, count);
    }
    return map;
  }, [batches, students]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings({
        ...settings,
        campusName: campusName.trim() || settings.campusName,
        academicTerm: academicTerm.trim() || settings.academicTerm,
        timezone,
        defaultLatePolicy,
        defaultMaxFileMb: Number(defaultMaxFileMb) || 25,
        autoNotifyStudents,
        defaultAllowResubmission,
        autoBackupEnabled,
        portalNotice: portalNotice.trim().slice(0, 450),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutoBackup = async (enabled: boolean) => {
    setAutoBackupEnabled(enabled);
    await saveSettings({
      ...settings,
      autoBackupEnabled: enabled,
    });
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchName.trim() || !newBatchCode.trim()) return;
    await saveBatch({
      id: makeId('batch'),
      name: newBatchName.trim(),
      code: newBatchCode.trim().toUpperCase(),
      course: newBatchCourse.trim() || 'Web & Mobile App Development',
      instructorName: account?.displayName || 'Sir Tatheer',
      term: academicTerm,
      status: 'active',
    });
    setNewBatchName('');
    setNewBatchCode('');
    setNewBatchCourse('');
  };

  const handleRestoreSnapshot = async (snapIndex: number) => {
    const snap = adminAutoBackups[snapIndex];
    if (!snap) return;
    const confirmed = await requestConfirm({
      title: 'Restore Backup Snapshot?',
      message: `This will restore ${snap.summary} captured on ${formatDateTime(snap.createdAt)}. Existing matching records will be updated.`,
      confirmLabel: 'Yes, Restore Backup',
      cancelLabel: 'Cancel',
      tone: 'warning',
    });
    if (!confirmed) return;
    setRestoringBackup(true);
    try {
      await restoreAdminBackup(snap.payload);
    } finally {
      setRestoringBackup(false);
    }
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_BACKUP_JSON_BYTES) {
      pushToast('Backup file exceeds the 5 MB safety limit.', 'error');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseAndValidateAdminBackup(text);
      if (!parsed.ok) {
        pushToast(parsed.error, 'error');
        return;
      }

      const counts = parsed.backup.counts;
      const summary = `${counts.batches} classes · ${counts.students} students · ${counts.assignments} assignments · ${counts.forms} forms`;
      const confirmed = await requestConfirm({
        title: 'Restore From Emergency Backup File?',
        message: `Backup created ${formatDateTime(parsed.backup.createdAt)} (${summary}). Restore this data into your workspace?`,
        confirmLabel: 'Yes, Restore File',
        cancelLabel: 'Cancel',
        tone: 'warning',
      });
      if (!confirmed) return;

      setRestoringBackup(true);
      await restoreAdminBackup(parsed.backup);
    } catch {
      pushToast('Could not read the selected backup file.', 'error');
    } finally {
      setRestoringBackup(false);
    }
  };

  const handleExecuteClearAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetConfirmText.trim() !== 'CLEAR ALL') return;
    setClearingAll(true);
    try {
      const ok = await clearAllCampusData();
      if (ok) {
        setConfirmResetOpen(false);
        setResetConfirmText('');
      }
    } finally {
      setClearingAll(false);
    }
  };

  const latestBackup = adminAutoBackups[0] || null;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="pb-3 border-b border-[#DCE7F7]">
        <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">Portal Settings</h2>
      </div>

      <form onSubmit={handleSave} className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-xl p-6 space-y-5 shadow-xs">
        <h3 className="font-display text-base font-bold text-[#0F274A]">Academic &amp; Submission Policies</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cfg-name" className={labelClass}>Campus / Institute Name</label>
            <input id="cfg-name" value={campusName} onChange={(e) => setCampusName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="cfg-term" className={labelClass}>Active Academic Term</label>
            <input id="cfg-term" value={academicTerm} onChange={(e) => setAcademicTerm(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="cfg-tz" className={labelClass}>Configured Timezone</label>
            <PillSelect
              id="cfg-tz"
              icon={Globe}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full"
            >
              <option value="Asia/Karachi">Asia/Karachi (PKT, UTC+5)</option>
              <option value="UTC">UTC</option>
              <option value="Asia/Dubai">Asia/Dubai (UTC+4)</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
            </PillSelect>
          </div>
          <div>
            <label htmlFor="cfg-late" className={labelClass}>Default Late Submission Policy</label>
            <PillSelect
              id="cfg-late"
              icon={Clock}
              value={defaultLatePolicy}
              onChange={(e) => setDefaultLatePolicy(e.target.value as LatePolicy)}
              className="w-full"
            >
              <option value="allow_late">Accept &amp; mark Late</option>
              <option value="reject_late">Reject past deadline</option>
            </PillSelect>
          </div>
          <div>
            <label htmlFor="cfg-mb" className={labelClass}>Default Max Attachment Size (MB)</label>
            <input id="cfg-mb" type="number" min={1} max={250} value={defaultMaxFileMb} onChange={(e) => setDefaultMaxFileMb(Number(e.target.value))} className={`${inputClass} tabular-nums`} />
          </div>
          <div>
            <label htmlFor="cfg-notice" className={labelClass}>Portal Banner Note (Optional)</label>
            <input
              id="cfg-notice"
              value={portalNotice}
              onChange={(e) => setPortalNotice(e.target.value)}
              placeholder="e.g., Batch 5 Demo Week begins Monday"
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#E5EEFA] text-sm text-[#0F274A]">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoNotifyStudents}
              onChange={(e) => setAutoNotifyStudents(e.target.checked)}
              className="accent-[#1D4ED8] w-4 h-4"
            />
            <span>Automatically notify students when new assignments or announcements publish</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={defaultAllowResubmission}
              onChange={(e) => setDefaultAllowResubmission(e.target.checked)}
              className="accent-[#1D4ED8] w-4 h-4"
            />
            <span>Allow students to update project submissions before deadline closes</span>
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={saving} className={btnEmeraldClass}>
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Portal Settings'}
          </button>
        </div>
      </form>

      {/* Manage Batches & Cohorts (Add + Remove) */}
      <div className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F274A]">Manage Batches &amp; Cohorts</h3>
            <p className="text-xs text-[#526F99] mt-0.5">
              Add new batches or remove retired cohorts from your workspace.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 rounded-lg">
            {batches.length} {batches.length === 1 ? 'Batch' : 'Batches'}
          </span>
        </div>

        <div className="divide-y divide-[#E5EEFA]">
          {batches.map((b) => {
            const count = batchStudentCounts.get(b.id) ?? 0;
            return (
              <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0F274A] truncate">{b.name}</span>
                    <span className="font-mono text-[11px] text-[#1D4ED8] bg-[#EFF6FF] border border-[#DBEAFE] px-1.5 py-0.5 rounded">
                      {b.code}
                    </span>
                  </div>
                  <div className="text-xs text-[#526F99] mt-0.5">
                    {b.course} · <span className="font-mono tabular-nums">{count}</span>{' '}
                    {count === 1 ? 'student' : 'students'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void deleteBatch(b.id)}
                  aria-label={`Delete batch ${b.name}`}
                  title={`Remove ${b.name}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              </div>
            );
          })}
          {batches.length === 0 && (
            <div className="py-6 text-center text-xs text-[#526F99]">
              No batches configured yet. Add your first batch below.
            </div>
          )}
        </div>

        <form onSubmit={handleAddBatch} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2">
          <input
            value={newBatchName}
            onChange={(e) => setNewBatchName(e.target.value)}
            placeholder="Batch Name"
            aria-label="New batch name"
            className={inputClass}
          />
          <input
            value={newBatchCode}
            onChange={(e) => setNewBatchCode(e.target.value)}
            placeholder="Code (WMA-13)"
            aria-label="New batch code"
            className={inputClass}
          />
          <input
            value={newBatchCourse}
            onChange={(e) => setNewBatchCourse(e.target.value)}
            placeholder="Course"
            aria-label="New batch course"
            className={inputClass}
          />
          <button type="submit" className={btnSecondaryClass}>
            <Plus className="w-4 h-4" /> Add Batch
          </button>
        </form>
      </div>

      {/* Auto-Backup & Emergency Recovery */}
      <div className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5EEFA]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <HardDriveDownload className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">
                Auto-Backup &amp; Emergency Recovery
              </h3>
              <p className="text-xs text-[#526F99] mt-0.5">
                Automatic local emergency snapshots plus downloadable JSON archives for instant recovery.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F274A] cursor-pointer select-none px-3 py-1.5 rounded-lg bg-[#F8FBFF] border border-[#DCE7F7]">
            <input
              type="checkbox"
              checked={autoBackupEnabled}
              onChange={(e) => void handleToggleAutoBackup(e.target.checked)}
              className="accent-[#1D4ED8] w-4 h-4"
            />
            <span>Auto-Backup Enabled</span>
          </label>
        </div>

        <div className="rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0F274A]">
              {latestBackup ? 'Latest Auto-Backup Snapshot Ready' : 'Waiting for first workspace snapshot'}
            </div>
            <div className="text-[11px] text-[#526F99] mt-0.5">
              {latestBackup
                ? `${formatDateTime(latestBackup.createdAt)} · ${latestBackup.summary}`
                : 'Click "Save Snapshot" or make changes with Auto-Backup enabled.'}
            </div>
          </div>
          {settings.lastBackupAt && (
            <span className="font-mono text-[10.5px] text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
              Last Export: {formatDateTime(settings.lastBackupAt)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={triggerAdminAutoBackupNow}
            className={btnSecondaryClass}
          >
            <History className="w-4 h-4 text-[#1D4ED8]" />
            Save Snapshot
          </button>
          <button
            type="button"
            onClick={downloadAdminBackup}
            className={btnEmeraldClass}
          >
            <Download className="w-4 h-4" />
            Download Emergency Backup (.json)
          </button>
          <label
            className={`${btnSecondaryClass} ${restoringBackup ? 'opacity-50 pointer-events-none' : ''}`}
          >
            <Upload className="w-4 h-4 text-[#1D4ED8]" />
            <span>{restoringBackup ? 'Restoring…' : 'Restore Backup File (.json)'}</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreFileChange}
              disabled={restoringBackup}
              className="hidden"
            />
          </label>
        </div>

        {adminAutoBackups.length > 0 && (
          <div className="pt-2 border-t border-[#E5EEFA] space-y-2">
            <div className="text-xs font-semibold text-[#1E3A6B]">Recent Local Emergency Snapshots</div>
            <div className="divide-y divide-[#E5EEFA] border border-[#DCE7F7] rounded-xl overflow-hidden bg-[#FFFFFF]">
              {adminAutoBackups.map((snap, idx) => (
                <div
                  key={snap.id}
                  className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F274A]">{formatDateTime(snap.createdAt)}</div>
                    <div className="text-[11px] text-[#526F99] truncate">{snap.summary}</div>
                  </div>
                  <button
                    type="button"
                    disabled={restoringBackup}
                    onClick={() => void handleRestoreSnapshot(idx)}
                    className="px-2.5 py-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[11px] font-semibold text-[#1D4ED8] cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sample Campus Data */}
      <div className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F274A]">Sample Campus Data</h3>
          <p className="text-xs text-[#526F99] mt-0.5">
            {mode === 'firebase'
              ? 'Populate your Firestore database with sample SMIT batches, students, assignments, and forms.'
              : 'Reset the local preview workspace back to the initial demonstration cohort.'}
          </p>
        </div>
        {mode === 'firebase' ? (
          <button type="button" onClick={() => void seedSampleData()} className={btnSecondaryClass}>
            <Database className="w-4 h-4" />
            Seed Sample Data
          </button>
        ) : (
          <button type="button" onClick={resetPreviewData} className={btnSecondaryClass}>
            <RotateCcw className="w-4 h-4" />
            Reset Preview Data
          </button>
        )}
      </div>

      {/* Danger Zone: Clear All Data */}
      <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3 max-w-xl">
          <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#991B1B]">
              Danger Zone — Clear All Workspace Data
            </h3>
            <p className="text-xs text-[#526F99] mt-0.5 leading-relaxed">
              Permanently empty all batches, students, assignments, submissions, announcements, forms, form responses, live sessions, and notifications so you can start fresh. Admin accounts and settings stay intact, and a local emergency backup is saved first.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setResetConfirmText('');
            setConfirmResetOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <Trash2 className="w-4 h-4" />
          Clear All Data
        </button>
      </div>

      <Modal
        open={confirmResetOpen}
        onClose={() => {
          if (!clearingAll) {
            setConfirmResetOpen(false);
            setResetConfirmText('');
          }
        }}
        title="Clear All Workspace Data?"
        subtitle="This will empty the entire admin & student campus database."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleExecuteClearAll} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed space-y-2">
            <p className="font-semibold">
              All batches, students, assignments, submissions, announcements, forms, responses, sessions, and notifications will be deleted.
            </p>
            <p>
              Staff admin logins and portal settings remain intact. An emergency snapshot is saved locally before clearing, and you can also download a JSON backup below.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F8FBFF] border border-[#DCE7F7]">
            <span className="text-xs font-medium text-[#0F274A]">Want a portable file copy first?</span>
            <button type="button" onClick={downloadAdminBackup} className={btnSecondaryClass}>
              <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Download Backup First
            </button>
          </div>

          <div>
            <label htmlFor="confirm-clear-all" className={labelClass}>
              Type <span className="font-mono text-[#DC2626]">CLEAR ALL</span> to confirm reset
            </label>
            <input
              id="confirm-clear-all"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="CLEAR ALL"
              autoComplete="off"
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5EEFA]">
            <button
              type="button"
              disabled={clearingAll}
              onClick={() => {
                setConfirmResetOpen(false);
                setResetConfirmText('');
              }}
              className={btnSecondaryClass}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resetConfirmText.trim() !== 'CLEAR ALL' || clearingAll}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {clearingAll ? 'Clearing Workspace…' : 'Confirm Clear All Data'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
