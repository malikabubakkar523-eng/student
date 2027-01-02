import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  HardDriveDownload,
  History,
  KeyRound,
  Laptop,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Upload
} from "lucide-react";
import { makeId, useCampus } from "../../context/CampusContext";
import { formatDateTime, matchesClassScope } from "../../utils/academicLogic";
import { MAX_BACKUP_JSON_BYTES, parseAndValidateAdminBackup } from "../../utils/backupLogic";
import { validatePasswordStrength } from "../../utils/security";
import { ActiveDevicesPanel } from "../security/ActiveDevicesPanel";
import { TwoFactorSettingsCard } from "../security/TwoFactorSettingsCard";
import {
  btnEmeraldClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
  Modal,
  PillSelect
} from "../ui/Primitives";

const ADMIN_SETTINGS_TABS = [
  { id: "general", label: "General", icon: Settings },
  { id: "batches", label: "Batches", icon: GraduationCap },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "backup", label: "Backup", icon: HardDriveDownload },
  { id: "logins", label: "Logins", icon: Laptop }
];

function TeacherSettings() {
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
    changeStudentPassword,
    requestConfirm,
    pushToast
  } = useCampus();

  const [activeTab, setActiveTab] = useState("general");
  const [campusName, setCampusName] = useState(settings.campusName);
  const [academicTerm, setAcademicTerm] = useState(settings.academicTerm);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [defaultLatePolicy, setDefaultLatePolicy] = useState(settings.defaultLatePolicy);
  const [defaultMaxFileMb, setDefaultMaxFileMb] = useState(settings.defaultMaxFileMb);
  const [autoNotifyStudents, setAutoNotifyStudents] = useState(settings.autoNotifyStudents ?? true);
  const [defaultAllowResubmission, setDefaultAllowResubmission] = useState(settings.defaultAllowResubmission ?? true);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(settings.autoBackupEnabled ?? true);
  const [portalNotice, setPortalNotice] = useState(settings.portalNotice || "");
  const [saving, setSaving] = useState(false);

  const [newBatchName, setNewBatchName] = useState("");
  const [newBatchCode, setNewBatchCode] = useState("");
  const [newBatchCourse, setNewBatchCourse] = useState("");

  const [restoringBackup, setRestoringBackup] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [clearingAll, setClearingAll] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState(null);
  const [pwSuccess, setPwSuccess] = useState(null);

  useEffect(() => {
    setCampusName(settings.campusName);
    setAcademicTerm(settings.academicTerm);
    setTimezone(settings.timezone);
    setDefaultLatePolicy(settings.defaultLatePolicy);
    setDefaultMaxFileMb(settings.defaultMaxFileMb);
    setAutoNotifyStudents(settings.autoNotifyStudents ?? true);
    setDefaultAllowResubmission(settings.defaultAllowResubmission ?? true);
    setAutoBackupEnabled(settings.autoBackupEnabled ?? true);
    setPortalNotice(settings.portalNotice || "");
  }, [settings]);

  const batchStudentCounts = useMemo(() => {
    const map = new Map();
    for (const batch of batches) {
      const count = students.filter(
        (s) => matchesClassScope(s, { id: batch.id, name: batch.name }, { includeGlobal: false })
      ).length;
      map.set(batch.id, count);
    }
    return map;
  }, [batches, students]);

  const handleSave = async (e) => {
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
        portalNotice: portalNotice.trim().slice(0, 450)
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAdminPasswordChange = async (e) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (!currentPassword) {
      setPwError("Enter your current password.");
      return;
    }
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      setPwError(strength.errors[0] || "Choose a stronger password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await changeStudentPassword(currentPassword, newPassword);
      if (!res.ok) {
        setPwError(res.error || "Could not update password.");
      } else {
        setPwSuccess("Admin password updated. Previous passwords cannot be reused.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } finally {
      setPwSaving(false);
    }
  };

  const handleToggleAutoBackup = async (enabled) => {
    setAutoBackupEnabled(enabled);
    await saveSettings({ ...settings, autoBackupEnabled: enabled });
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    if (!newBatchName.trim() || !newBatchCode.trim()) return;
    await saveBatch({
      id: makeId("batch"),
      name: newBatchName.trim(),
      code: newBatchCode.trim().toUpperCase(),
      course: newBatchCourse.trim() || "Web & Mobile App Development",
      instructorName: account?.displayName || "Instructor",
      term: academicTerm,
      status: "active"
    });
    setNewBatchName("");
    setNewBatchCode("");
    setNewBatchCourse("");
  };

  const handleRestoreSnapshot = async (snapIndex) => {
    const snap = adminAutoBackups[snapIndex];
    if (!snap) return;
    const confirmed = await requestConfirm({
      title: "Restore Backup Snapshot?",
      message: `This will restore ${snap.summary} captured on ${formatDateTime(snap.createdAt)}. Existing matching records will be updated.`,
      confirmLabel: "Yes, Restore Backup",
      cancelLabel: "Cancel",
      tone: "warning"
    });
    if (!confirmed) return;
    setRestoringBackup(true);
    try {
      await restoreAdminBackup(snap.payload);
    } finally {
      setRestoringBackup(false);
    }
  };

  const handleRestoreFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BACKUP_JSON_BYTES) {
      pushToast("Backup file exceeds the 5 MB safety limit.", "error");
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseAndValidateAdminBackup(text);
      if (!parsed.ok) {
        pushToast(parsed.error, "error");
        return;
      }
      const counts = parsed.backup.counts;
      const summary = `${counts.batches} classes \xB7 ${counts.students} students \xB7 ${counts.assignments} assignments \xB7 ${counts.forms} forms`;
      const confirmed = await requestConfirm({
        title: "Restore From Emergency Backup File?",
        message: `Backup created ${formatDateTime(parsed.backup.createdAt)} (${summary}). Restore this data into your workspace?`,
        confirmLabel: "Yes, Restore File",
        cancelLabel: "Cancel",
        tone: "warning"
      });
      if (!confirmed) return;
      setRestoringBackup(true);
      await restoreAdminBackup(parsed.backup);
    } catch {
      pushToast("Could not read the selected backup file.", "error");
    } finally {
      setRestoringBackup(false);
    }
  };

  const handleExecuteClearAll = async (e) => {
    e.preventDefault();
    if (resetConfirmText.trim() !== "CLEAR ALL") return;
    setClearingAll(true);
    try {
      const ok = await clearAllCampusData();
      if (ok) {
        setConfirmResetOpen(false);
        setResetConfirmText("");
      }
    } finally {
      setClearingAll(false);
    }
  };

  const latestBackup = adminAutoBackups[0] || null;

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Classic Admin Settings Header & Tabs */}
      <div className="bg-white border border-[#DCE7F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
              Portal Settings
            </h2>
            <p className="text-xs text-[#526F99] mt-0.5">
              Manage academic policies, cohorts, admin security, backups, and linked devices.
            </p>
          </div>
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
              account?.twoFactorEnabled
                ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
                : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
            }`}
          >
            {account?.twoFactorEnabled ? "2-Step Protected" : "2-Step Not Active"}
          </span>
        </div>

        <nav
          aria-label="Admin settings sections"
          className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-t border-[#E5EEFA] pt-3"
        >
          {ADMIN_SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center sm:justify-start gap-2 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-xl text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[#0066FF] text-white shadow-[0_6px_16px_rgba(0,102,255,0.24)]"
                    : "bg-[#F5F9FF] text-[#39557D] hover:bg-[#EBF3FF] hover:text-[#0F274A]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* GENERAL */}
      {activeTab === "general" && (
        <form onSubmit={handleSave} className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs smit-panel-in">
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
              <PillSelect id="cfg-tz" icon={Globe} value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full">
                <option value="Asia/Karachi">Asia/Karachi (PKT, UTC+5)</option>
                <option value="UTC">UTC</option>
                <option value="Asia/Dubai">Asia/Dubai (UTC+4)</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
              </PillSelect>
            </div>
            <div>
              <label htmlFor="cfg-late" className={labelClass}>Default Late Submission Policy</label>
              <PillSelect id="cfg-late" icon={Clock} value={defaultLatePolicy} onChange={(e) => setDefaultLatePolicy(e.target.value)} className="w-full">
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
              <input id="cfg-notice" value={portalNotice} onChange={(e) => setPortalNotice(e.target.value)} placeholder="e.g., Mid-Term Demo Week begins Monday" className={inputClass} />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E5EEFA] text-sm text-[#0F274A]">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={autoNotifyStudents} onChange={(e) => setAutoNotifyStudents(e.target.checked)} className="accent-[#0066FF] w-4 h-4" />
              <span>Automatically notify students when new assignments or announcements publish</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={defaultAllowResubmission} onChange={(e) => setDefaultAllowResubmission(e.target.checked)} className="accent-[#0066FF] w-4 h-4" />
              <span>Allow students to update project submissions before deadline closes</span>
            </label>
          </div>

          <div className="pt-2 flex justify-end">
            <button type="submit" disabled={saving} className={btnEmeraldClass}>
              <Save className="w-4 h-4" />
              {saving ? "Saving\u2026" : "Save Portal Settings"}
            </button>
          </div>
        </form>
      )}

      {/* BATCHES */}
      {activeTab === "batches" && (
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs smit-panel-in">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">Manage Batches &amp; Cohorts</h3>
              <p className="text-xs text-[#526F99] mt-0.5">Add new batches or remove retired cohorts from your workspace.</p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#0066FF] bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 rounded-full">
              {batches.length} {batches.length === 1 ? "Batch" : "Batches"}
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
                      <span className="font-mono text-[11px] text-[#0066FF] bg-[#EFF6FF] border border-[#DBEAFE] px-1.5 py-0.5 rounded">
                        {b.code}
                      </span>
                    </div>
                    <div className="text-xs text-[#526F99] mt-0.5">
                      {b.course} · <span className="font-mono tabular-nums">{count}</span> {count === 1 ? "student" : "students"}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void deleteBatch(b.id)}
                    aria-label={`Delete batch ${b.name}`}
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
            <input value={newBatchName} onChange={(e) => setNewBatchName(e.target.value)} placeholder="Batch Name" className={inputClass} />
            <input value={newBatchCode} onChange={(e) => setNewBatchCode(e.target.value)} placeholder="Code (WMA-13)" className={inputClass} />
            <input value={newBatchCourse} onChange={(e) => setNewBatchCourse(e.target.value)} placeholder="Course" className={inputClass} />
            <button type="submit" className={btnSecondaryClass}>
              <Plus className="w-4 h-4" /> Add Batch
            </button>
          </form>
        </div>
      )}

      {/* SECURITY & 2FA */}
      {activeTab === "security" && (
        <div className="space-y-5 smit-panel-in">
          <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex items-start gap-3 pb-4 border-b border-[#E5EEFA]">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#0F274A]">Change Admin Password</h3>
                <p className="text-xs text-[#526F99] mt-0.5">
                  Previous passwords are permanently blocked from reuse.
                </p>
              </div>
            </div>

            {pwError && (
              <div role="alert" className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwError}</span>
              </div>
            )}
            {pwSuccess && (
              <div role="status" className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwSuccess}</span>
              </div>
            )}

            <form onSubmit={handleAdminPasswordChange} className="space-y-4">
              <div>
                <label htmlFor="adm-curr-pw" className={labelClass}>Current Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input id="adm-curr-pw" type={showPw ? "text" : "password"} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={`${inputClass} pl-9 pr-10`} />
                  <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] cursor-pointer">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="adm-new-pw" className={labelClass}>New Password</label>
                  <input id="adm-new-pw" type={showPw ? "text" : "password"} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="8+ chars (Aa1...)" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="adm-cfm-pw" className={labelClass}>Confirm New Password</label>
                  <input id="adm-cfm-pw" type={showPw ? "text" : "password"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={pwSaving} className={btnEmeraldClass}>
                  <KeyRound className="w-4 h-4" />
                  {pwSaving ? "Updating\u2026" : "Update Admin Password"}
                </button>
              </div>
            </form>
          </div>

          <TwoFactorSettingsCard />
        </div>
      )}

      {/* BACKUP & DANGER ZONE */}
      {activeTab === "backup" && (
        <div className="space-y-5 smit-panel-in">
          <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5EEFA]">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center shrink-0">
                  <HardDriveDownload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F274A]">Auto-Backup &amp; Emergency Recovery</h3>
                  <p className="text-xs text-[#526F99] mt-0.5">Automatic snapshots plus downloadable JSON archives for instant recovery.</p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F274A] cursor-pointer px-3 py-1.5 rounded-lg bg-[#F8FBFF] border border-[#DCE7F7]">
                <input type="checkbox" checked={autoBackupEnabled} onChange={(e) => void handleToggleAutoBackup(e.target.checked)} className="accent-[#0066FF] w-4 h-4" />
                <span>Auto-Backup Enabled</span>
              </label>
            </div>

            <div className="rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0F274A]">
                  {latestBackup ? "Latest Auto-Backup Snapshot Ready" : "Waiting for first workspace snapshot"}
                </div>
                <div className="text-[11px] text-[#526F99] mt-0.5">
                  {latestBackup ? `${formatDateTime(latestBackup.createdAt)} \xB7 ${latestBackup.summary}` : 'Click "Save Snapshot" or make changes with Auto-Backup enabled.'}
                </div>
              </div>
              {settings.lastBackupAt && (
                <span className="font-mono text-[10.5px] text-[#0066FF] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
                  Last Export: {formatDateTime(settings.lastBackupAt)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={triggerAdminAutoBackupNow} className={btnSecondaryClass}>
                <History className="w-4 h-4 text-[#0066FF]" />
                Save Snapshot
              </button>
              <button type="button" onClick={downloadAdminBackup} className={btnEmeraldClass}>
                <Download className="w-4 h-4" />
                Download Emergency Backup (.json)
              </button>
              <label className={`${btnSecondaryClass} cursor-pointer ${restoringBackup ? "opacity-50 pointer-events-none" : ""}`}>
                <Upload className="w-4 h-4 text-[#0066FF]" />
                <span>{restoringBackup ? "Restoring\u2026" : "Restore Backup File (.json)"}</span>
                <input type="file" accept="application/json,.json" onChange={handleRestoreFileChange} disabled={restoringBackup} className="hidden" />
              </label>
            </div>

            {adminAutoBackups.length > 0 && (
              <div className="pt-2 border-t border-[#E5EEFA] space-y-2">
                <div className="text-xs font-semibold text-[#1E3A6B]">Recent Local Emergency Snapshots</div>
                <div className="divide-y divide-[#E5EEFA] border border-[#DCE7F7] rounded-xl overflow-hidden bg-white">
                  {adminAutoBackups.map((snap, idx) => (
                    <div key={snap.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0F274A]">{formatDateTime(snap.createdAt)}</div>
                        <div className="text-[11px] text-[#526F99] truncate">{snap.summary}</div>
                      </div>
                      <button
                        type="button"
                        disabled={restoringBackup}
                        onClick={() => void handleRestoreSnapshot(idx)}
                        className="px-2.5 py-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[11px] font-semibold text-[#0066FF] cursor-pointer disabled:opacity-50"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">Sample Campus Data</h3>
              <p className="text-xs text-[#526F99] mt-0.5">
                {mode === "live" ? "Populate MongoDB with sample SMIT batches, students, assignments, and forms." : "Reset preview workspace back to the initial cohort."}
              </p>
            </div>
            {mode === "live" ? (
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

          <div className="bg-white border border-[#FECACA] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3 max-w-xl">
              <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#991B1B]">Danger Zone — Clear All Workspace Data</h3>
                <p className="text-xs text-[#526F99] mt-0.5 leading-relaxed">
                  Permanently empty all batches, students, assignments, submissions, announcements, forms, and notifications.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setResetConfirmText("");
                setConfirmResetOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear All Data
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE LOGINS & DEVICES */}
      {activeTab === "logins" && <ActiveDevicesPanel />}

      <Modal
        open={confirmResetOpen}
        onClose={() => {
          if (!clearingAll) {
            setConfirmResetOpen(false);
            setResetConfirmText("");
          }
        }}
        title="Clear All Workspace Data?"
        subtitle="This will empty the entire admin & student campus database."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleExecuteClearAll} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
            All batches, students, assignments, submissions, announcements, forms, responses, sessions, and notifications will be deleted.
          </div>
          <div>
            <label htmlFor="confirm-clear-all" className={labelClass}>
              Type <span className="font-mono text-[#DC2626]">CLEAR ALL</span> to confirm reset
            </label>
            <input id="confirm-clear-all" value={resetConfirmText} onChange={(e) => setResetConfirmText(e.target.value)} placeholder="CLEAR ALL" autoComplete="off" className={inputClass} />
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5EEFA]">
            <button type="button" disabled={clearingAll} onClick={() => setConfirmResetOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" disabled={resetConfirmText.trim() !== "CLEAR ALL" || clearingAll} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-xl disabled:opacity-50 cursor-pointer">
              <Trash2 className="w-4 h-4" />
              {clearingAll ? "Clearing\u2026" : "Confirm Clear All Data"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export {
  TeacherSettings
};
