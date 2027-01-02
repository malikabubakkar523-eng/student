import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HardDriveDownload,
  History,
  ImagePlus,
  KeyRound,
  Laptop,
  Link2,
  Lock,
  Save,
  ShieldCheck,
  Upload,
  User
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { calculateProfileCompletion, formatDateTime, isSafeExternalUrl } from "../../utils/academicLogic";
import { createStudentBackupPayload, MAX_BACKUP_JSON_BYTES } from "../../utils/backupLogic";
import { fileToCompressedDataUrl } from "../../utils/imageUpload";
import { validatePasswordStrength } from "../../utils/security";
import { ActiveDevicesPanel } from "../security/ActiveDevicesPanel";
import { TwoFactorSettingsCard } from "../security/TwoFactorSettingsCard";
import {
  Avatar,
  btnEmeraldClass,
  btnSecondaryClass,
  ImageLightbox,
  inputClass,
  labelClass,
  PillSelect,
  SectionTabBar,
  SectionTabButton
} from "../ui/Primitives";

const SETTINGS_TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "backup", label: "Backup", icon: HardDriveDownload },
  { id: "logins", label: "Logins", icon: Laptop }
];

function StudentProfilePage() {
  const {
    currentStudentProfile,
    account,
    batches,
    assignments,
    submissions,
    announcements,
    forms,
    formResponses,
    sessions,
    studentAutoBackups,
    downloadStudentBackup,
    saveStudentBackupSnapshot,
    restoreStudentBackupProfile,
    completeStudentOnboarding,
    changeStudentPassword,
    requestPasswordReset,
    requestConfirm,
    pushToast
  } = useCampus();

  const [activeTab, setActiveTab] = useState("profile");
  const [fullName, setFullName] = useState(currentStudentProfile?.fullName || account?.displayName || "");
  const [fatherName, setFatherName] = useState(currentStudentProfile?.fatherName || "");
  const [whatsapp, setWhatsapp] = useState(currentStudentProfile?.whatsapp || "");
  const [address, setAddress] = useState(currentStudentProfile?.address || "");
  const [city, setCity] = useState(currentStudentProfile?.city || "");
  const [gender, setGender] = useState(currentStudentProfile?.gender || "");
  const [bio, setBio] = useState(currentStudentProfile?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(currentStudentProfile?.avatarUrl || account?.photoUrl || "");
  const [photoTab, setPhotoTab] = useState("upload");
  const [photoUrlDraft, setPhotoUrlDraft] = useState("");
  const [photoUrlError, setPhotoUrlError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState(null);
  const [pwSuccess, setPwSuccess] = useState(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!currentStudentProfile) return;
    setFullName(currentStudentProfile.fullName || account?.displayName || "");
    setFatherName(currentStudentProfile.fatherName || "");
    setWhatsapp(currentStudentProfile.whatsapp || "");
    setAddress(currentStudentProfile.address || "");
    setCity(currentStudentProfile.city || "");
    setGender(currentStudentProfile.gender || "");
    setBio(currentStudentProfile.bio || "");
    setAvatarUrl(currentStudentProfile.avatarUrl || account?.photoUrl || "");
  }, [currentStudentProfile, account?.displayName, account?.photoUrl]);

  const progress = useMemo(
    () => calculateProfileCompletion({
      fullName,
      email: currentStudentProfile?.email || account?.email,
      whatsapp,
      course: currentStudentProfile?.course,
      batchName: currentStudentProfile?.batchName,
      batchNumber: currentStudentProfile?.batchNumber,
      studentId: currentStudentProfile?.studentId
    }),
    [fullName, whatsapp, currentStudentProfile, account]
  );

  const pwStrength = useMemo(() => validatePasswordStrength(newPassword), [newPassword]);

  const studentBackupStats = useMemo(
    () => createStudentBackupPayload({
      studentProfile: currentStudentProfile,
      accountUid: account?.uid,
      accountEmail: account?.email,
      accountName: account?.displayName,
      batches,
      assignments,
      submissions,
      announcements,
      forms,
      formResponses,
      sessions
    }).counts,
    [
      account?.displayName,
      account?.email,
      account?.uid,
      announcements,
      assignments,
      batches,
      currentStudentProfile,
      formResponses,
      forms,
      sessions,
      submissions
    ]
  );

  const latestStudentBackup = studentAutoBackups[0] || null;

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUrlError(null);
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 480, 0.8);
      setAvatarUrl(dataUrl);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Could not read that image. Please choose a valid JPG, PNG, WebP, or GIF.",
        "error"
      );
    }
    e.target.value = "";
  };

  const handleApplyPhotoUrl = () => {
    const trimmed = photoUrlDraft.trim();
    if (!isSafeExternalUrl(trimmed)) {
      setPhotoUrlError("Please enter a valid image URL starting with https:// or http://.");
      return;
    }
    setPhotoUrlError(null);
    setAvatarUrl(trimmed);
    setPhotoUrlDraft("");
    pushToast("Photo URL preview applied. Click Save Changes to sync your profile.");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await completeStudentOnboarding({
        fullName: fullName.trim(),
        fatherName: fatherName.trim(),
        whatsapp: whatsapp.trim(),
        address: address.trim(),
        city: city.trim(),
        gender: gender.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
        studentId: currentStudentProfile?.studentId,
        course: currentStudentProfile?.course,
        batchId: currentStudentProfile?.batchId,
        batchName: currentStudentProfile?.batchName,
        batchNumber: currentStudentProfile?.batchNumber,
        session: currentStudentProfile?.session
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (!currentPassword) {
      setPwError("Please enter your current password.");
      return;
    }
    if (!pwStrength.valid) {
      setPwError(pwStrength.errors[0] || "New password must be 8+ characters with uppercase, lowercase, and a number.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError("New password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setPwError("You cannot reuse your current password. Please choose a brand-new password.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await changeStudentPassword(currentPassword, newPassword);
      if (!res.ok) {
        setPwError(res.error || "Could not update password.");
      } else {
        setPwSuccess("Password updated successfully. Your previous password can no longer be reused.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
      }
    } finally {
      setPwSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    const targetEmail = currentStudentProfile?.email || account?.email || "";
    if (!targetEmail) return;
    setPwError(null);
    setPwSuccess(null);
    setPwSaving(true);
    try {
      const res = await requestPasswordReset(targetEmail);
      if (res.ok) {
        setPwSuccess(`A password reset link has been sent to ${targetEmail}.`);
      } else {
        setPwError(res.error || "Could not send reset email.");
      }
    } finally {
      setPwSaving(false);
    }
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BACKUP_JSON_BYTES) {
      pushToast("Backup file exceeds the 5 MB safety limit.", "error");
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || parsed.kind !== "smit_edu_student_backup" || !parsed.data?.profile) {
        pushToast("Invalid student backup file. Please upload a SMIT Edu student backup (.json).", "error");
        return;
      }
      const ok = await requestConfirm({
        title: "Restore Profile From Backup?",
        message: `Restore your profile details saved on ${formatDateTime(parsed.createdAt)}?`,
        confirmLabel: "Restore Profile",
        cancelLabel: "Cancel",
        tone: "warning"
      });
      if (!ok) return;
      setRestoring(true);
      await restoreStudentBackupProfile(parsed);
    } catch {
      pushToast("Could not read that backup file. Please select a valid .json file.", "error");
    } finally {
      setRestoring(false);
    }
  };

  const handleRestoreSnapshot = async (snap) => {
    if (!snap?.payload) return;
    const ok = await requestConfirm({
      title: "Restore Snapshot?",
      message: `Restore your profile from snapshot saved on ${formatDateTime(snap.createdAt)}?`,
      confirmLabel: "Restore",
      cancelLabel: "Cancel",
      tone: "warning"
    });
    if (!ok) return;
    setRestoring(true);
    try {
      await restoreStudentBackupProfile(snap.payload);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Settings Header with 4 Dedicated Tabs */}
      <div className="bg-white border border-[#DCE7F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={avatarUrl} name={fullName || "Student"} size="md" onClick={() => setLightboxOpen(true)} />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A] truncate">
                Account Settings
              </h2>
              <p className="text-xs text-[#526F99] truncate">
                {currentStudentProfile?.email || account?.email}
              </p>
            </div>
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
          aria-label="Settings sections"
          className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-t border-[#E5EEFA] pt-3"
        >
          {SETTINGS_TABS.map((tab) => {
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

      {/* TAB 1: PROFILE */}
      {activeTab === "profile" && (
        <form onSubmit={handleSave} className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs smit-panel-in">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E5EEFA]">
            <div className="flex items-start gap-4 min-w-0 flex-1">
              <Avatar
                src={avatarUrl}
                name={fullName || "Student"}
                size="xl"
                onClick={() => setLightboxOpen(true)}
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-bold text-[#0F274A] truncate">{fullName}</h3>
                <p className="text-xs text-[#526F99] truncate">
                  {[currentStudentProfile?.studentId, currentStudentProfile?.batchName, currentStudentProfile?.session]
                    .filter(Boolean)
                    .join(" \xB7 ")}
                </p>

                <div className="mt-3 space-y-2">
                  <SectionTabBar ariaLabel="Profile photo source tabs">
                    <SectionTabButton
                      active={photoTab === "upload"}
                      onClick={() => {
                        setPhotoTab("upload");
                        setPhotoUrlError(null);
                      }}
                      icon={ImagePlus}
                      label="Upload Picture"
                    />
                    <SectionTabButton
                      active={photoTab === "url"}
                      onClick={() => setPhotoTab("url")}
                      icon={Link2}
                      label="Image URL"
                    />
                  </SectionTabBar>

                  {photoTab === "upload" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className={`${btnSecondaryClass} px-3 py-1.5 text-xs cursor-pointer`}>
                        <ImagePlus className="w-3.5 h-3.5 text-[#0066FF]" />
                        <span>Choose Photo</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarUrl("")}
                          className="text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-w-md">
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={photoUrlDraft}
                          onChange={(e) => setPhotoUrlDraft(e.target.value)}
                          placeholder="https://example.com/photo.jpg"
                          aria-label="Profile image URL"
                          className={`${inputClass} py-1.5 text-xs`}
                        />
                        <button
                          type="button"
                          onClick={handleApplyPhotoUrl}
                          className={`${btnSecondaryClass} py-1.5 px-3 text-xs shrink-0`}
                        >
                          Apply URL
                        </button>
                      </div>
                      {photoUrlError && <p className="text-[11px] text-[#DC2626]">{photoUrlError}</p>}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <div className="text-xl font-bold font-display text-[#0066FF] tabular-nums">{progress.percentage}%</div>
              <div className="text-[11px] text-[#526F99]">Profile Complete</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sp-name" className={labelClass}>Full Name</label>
              <input id="sp-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="sp-fname" className={labelClass}>Father Name</label>
              <input id="sp-fname" value={fatherName} onChange={(e) => setFatherName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="sp-email" className={labelClass}>Registered Email</label>
              <input id="sp-email" value={currentStudentProfile?.email || account?.email || ""} disabled className={`${inputClass} opacity-75`} />
            </div>
            <div>
              <label htmlFor="sp-wa" className={labelClass}>WhatsApp Number</label>
              <input id="sp-wa" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="sp-city" className={labelClass}>City</label>
              <input id="sp-city" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="sp-gender" className={labelClass}>Gender</label>
              <PillSelect
                id="sp-gender"
                icon={User}
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full"
              >
                <option value="">Prefer not to say</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </PillSelect>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sp-address" className={labelClass}>Complete Address</label>
              <input id="sp-address" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} placeholder="House / Street / Block / Area / City" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sp-bio" className={labelClass}>Short Biography</label>
              <textarea id="sp-bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#E5EEFA]">
            <button type="submit" disabled={saving} className={btnEmeraldClass}>
              <Save className="w-4 h-4" />
              {saving ? "Saving\u2026" : "Save Profile Changes"}
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: SECURITY (Change Password with History Protection + 16-Digit 2FA) */}
      {activeTab === "security" && (
        <div className="space-y-5 smit-panel-in">
          <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex items-start gap-3 pb-4 border-b border-[#E5EEFA]">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#0F274A]">
                  Change Password
                </h3>
                <p className="text-xs text-[#526F99] mt-0.5 leading-relaxed">
                  For your protection, once a password is changed it cannot be reused again—always pick a fresh, unique password.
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

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label htmlFor="sp-curr-pw" className={labelClass}>Current Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sp-curr-pw"
                    type={showCurrent ? "text" : "password"}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className={`${inputClass} pl-9 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    aria-label={showCurrent ? "Hide current password" : "Show current password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sp-new-pw" className={labelClass}>New Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="sp-new-pw"
                      type={showNew ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="8+ chars (Aa1...)"
                      className={`${inputClass} pl-9 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      aria-label={showNew ? "Hide new password" : "Show new password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {newPassword && (
                    <div className="mt-2 space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#E5EEFA] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            pwStrength.score >= 3 ? "bg-[#16A34A]" : pwStrength.score === 2 ? "bg-[#F59E0B]" : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.max(15, (pwStrength.score / 4) * 100)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#526F99]">Strength: <strong>{pwStrength.label}</strong></p>
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor="sp-confirm-pw" className={labelClass}>Re-enter New Password</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="sp-confirm-pw"
                      type={showNew ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5EEFA]">
                <button
                  type="button"
                  onClick={handleSendResetEmail}
                  disabled={pwSaving}
                  className="text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
                >
                  Forgot current password? Send reset link
                </button>
                <button type="submit" disabled={pwSaving} className={btnEmeraldClass}>
                  <KeyRound className="w-4 h-4" />
                  {pwSaving ? "Updating\u2026" : "Update Password"}
                </button>
              </div>
            </form>
          </div>

          <TwoFactorSettingsCard />
        </div>
      )}

      {/* TAB 3: BACKUP & RESTORE */}
      {activeTab === "backup" && (
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs smit-panel-in">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center shrink-0">
                <HardDriveDownload className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#0F274A]">
                  Backup &amp; Restore Center
                </h3>
                <p className="text-xs text-[#526F99] mt-0.5 leading-relaxed">
                  Download a complete copy of your profile, assignments, submissions, grades, and forms—or restore your profile anytime from a saved snapshot or .json backup.
                </p>
              </div>
            </div>
            <span className="font-mono text-[10.5px] font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 rounded-full">
              Ready
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Assignments", val: studentBackupStats.assignments },
              { label: "My Submissions", val: studentBackupStats.submissions },
              { label: "Announcements", val: studentBackupStats.announcements },
              { label: "Forms", val: studentBackupStats.forms }
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-[#E5EEFA] bg-[#F8FBFF] px-3.5 py-3">
                <div className="text-[11px] font-medium text-[#526F99]">{item.label}</div>
                <div className="font-display text-xl font-bold text-[#0F274A] tabular-nums mt-0.5">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] p-3.5 text-xs text-[#526F99]">
            {latestStudentBackup
              ? `Latest saved snapshot: ${formatDateTime(latestStudentBackup.createdAt)}${latestStudentBackup.summary ? ` \xB7 ${latestStudentBackup.summary}` : ""}`
              : "No local snapshot saved yet. Click Save Snapshot or Download Backup below."}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={saveStudentBackupSnapshot} className={btnSecondaryClass}>
              <History className="w-4 h-4 text-[#0066FF]" />
              Save Snapshot
            </button>
            <button type="button" onClick={downloadStudentBackup} className={btnEmeraldClass}>
              <Download className="w-4 h-4" />
              Download Backup (.json)
            </button>
            <label className={`${btnSecondaryClass} cursor-pointer ${restoring ? "opacity-50 pointer-events-none" : ""}`}>
              <Upload className="w-4 h-4 text-[#0066FF]" />
              <span>{restoring ? "Restoring\u2026" : "Restore Backup (.json)"}</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                disabled={restoring}
                className="hidden"
              />
            </label>
          </div>

          {studentAutoBackups.length > 0 && (
            <div className="pt-3 border-t border-[#E5EEFA] space-y-2.5">
              <div className="text-xs font-bold text-[#0F274A]">Recent Saved Snapshots</div>
              <div className="divide-y divide-[#E5EEFA] border border-[#DCE7F7] rounded-xl overflow-hidden">
                {studentAutoBackups.map((snap) => (
                  <div key={snap.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#0F274A]">{formatDateTime(snap.createdAt)}</div>
                      {snap.summary && <div className="text-[11px] text-[#526F99] truncate">{snap.summary}</div>}
                    </div>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void handleRestoreSnapshot(snap)}
                      className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[11.5px] font-semibold text-[#0066FF] cursor-pointer disabled:opacity-50"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ACTIVE LOGINS & DEVICES */}
      {activeTab === "logins" && <ActiveDevicesPanel />}

      <ImageLightbox
        open={lightboxOpen}
        src={avatarUrl}
        title={fullName || "My Photo"}
        subtitle={currentStudentProfile?.studentId}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}

export {
  StudentProfilePage
};
