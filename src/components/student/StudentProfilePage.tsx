import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HardDriveDownload,
  ImagePlus,
  KeyRound,
  Link2,
  Lock,
  Mail,
  Save,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { calculateProfileCompletion, formatDateTime, isSafeExternalUrl } from '../../utils/academicLogic';
import { createStudentBackupPayload } from '../../utils/backupLogic';
import { fileToCompressedDataUrl } from '../../utils/imageUpload';
import { validatePasswordStrength } from '../../utils/security';
import { Avatar, btnEmeraldClass, btnSecondaryClass, ImageLightbox, inputClass, labelClass } from '../ui/Primitives';

export function StudentProfilePage() {
  const {
    currentStudentProfile,
    account,
    firebaseUser,
    mode,
    batches,
    assignments,
    submissions,
    announcements,
    forms,
    formResponses,
    sessions,
    studentAutoBackups,
    downloadStudentBackup,
    completeStudentOnboarding,
    changeStudentPassword,
    requestPasswordReset,
    pushToast,
  } = useCampus();

  const [fullName, setFullName] = useState(currentStudentProfile?.fullName || account?.displayName || '');
  const [fatherName, setFatherName] = useState(currentStudentProfile?.fatherName || '');
  const [whatsapp, setWhatsapp] = useState(currentStudentProfile?.whatsapp || '');
  const [address, setAddress] = useState(currentStudentProfile?.address || '');
  const [city, setCity] = useState(currentStudentProfile?.city || '');
  const [gender, setGender] = useState(currentStudentProfile?.gender || '');
  const [bio, setBio] = useState(currentStudentProfile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(currentStudentProfile?.avatarUrl || account?.photoUrl || '');
  const [photoTab, setPhotoTab] = useState<'upload' | 'url'>('upload');
  const [photoUrlDraft, setPhotoUrlDraft] = useState('');
  const [photoUrlError, setPhotoUrlError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const hasPasswordProvider = useMemo(() => {
    if (mode !== 'firebase') return true;
    return Boolean(firebaseUser?.providerData?.some((p) => p.providerId === 'password'));
  }, [firebaseUser?.providerData, mode]);

  const progress = useMemo(
    () =>
      calculateProfileCompletion({
        fullName,
        email: currentStudentProfile?.email || account?.email,
        whatsapp,
        course: currentStudentProfile?.course,
        batchName: currentStudentProfile?.batchName,
        batchNumber: currentStudentProfile?.batchNumber,
        studentId: currentStudentProfile?.studentId,
      }),
    [fullName, whatsapp, currentStudentProfile, account]
  );

  const studentBackupStats = useMemo(
    () =>
      createStudentBackupPayload({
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
        sessions,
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
      submissions,
    ]
  );
  const latestStudentBackup = studentAutoBackups[0] || null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUrlError(null);
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 480, 0.8);
      setAvatarUrl(dataUrl);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Could not read that image. Please choose a valid JPG, PNG, WebP, or GIF.',
        'error'
      );
    }
    e.target.value = '';
  };

  const handleApplyPhotoUrl = () => {
    const trimmed = photoUrlDraft.trim();
    if (!isSafeExternalUrl(trimmed)) {
      setPhotoUrlError('Please enter a valid image URL starting with https:// or http://.');
      return;
    }
    setPhotoUrlError(null);
    setAvatarUrl(trimmed);
    setPhotoUrlDraft('');
    pushToast('Photo URL preview applied. Click Save Changes to sync your profile.');
  };

  const handleSave = async (e: React.FormEvent) => {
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
        session: currentStudentProfile?.session,
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword) {
      setPwError('Please enter your current password.');
      return;
    }
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      setPwError(strength.errors[0] || 'New password must be 8+ characters with uppercase, lowercase, and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwError('New password must be different from your current password.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await changeStudentPassword(currentPassword, newPassword);
      if (!res.ok) {
        setPwError(res.error || 'Could not update password.');
      } else {
        setPwSuccess('Your password has been updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      }
    } finally {
      setPwSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    const targetEmail = currentStudentProfile?.email || account?.email || '';
    if (!targetEmail) return;
    setPwError(null);
    setPwSuccess(null);
    setPwSaving(true);
    try {
      const res = await requestPasswordReset(targetEmail);
      if (res.ok) {
        setPwSuccess(`A password setup / reset link has been sent to ${targetEmail}.`);
      } else {
        setPwError(res.error || 'Could not send reset email.');
      }
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="pb-3 border-b border-[#DCE7F7]">
        <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">My Profile</h2>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E5EEFA]">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <Avatar
              src={avatarUrl}
              name={fullName || 'Student'}
              size="xl"
              onClick={() => setLightboxOpen(true)}
            />
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-bold text-[#0F274A] truncate">{fullName}</h3>
              <p className="text-xs text-[#526F99] truncate">
                {[
                  currentStudentProfile?.studentId,
                  currentStudentProfile?.batchName,
                  currentStudentProfile?.session,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>

              {/* 2-Tab Photo Switcher: Upload Picture | Image URL */}
              <div className="mt-3 space-y-2">
                <div className="inline-flex rounded-lg border border-[#C7D7EE] bg-[#FFFFFF] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoTab('upload');
                      setPhotoUrlError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      photoTab === 'upload'
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-[#476285] hover:text-[#0F274A]'
                    }`}
                  >
                    <ImagePlus className="w-3 h-3" />
                    Upload Picture
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoTab('url')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      photoTab === 'url'
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-[#476285] hover:text-[#0F274A]'
                    }`}
                  >
                    <Link2 className="w-3 h-3" />
                    Image URL
                  </button>
                </div>

                {photoTab === 'upload' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className={`${btnSecondaryClass} px-3 py-1.5 text-xs cursor-pointer`}>
                      <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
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
                        onClick={() => setAvatarUrl('')}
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
            <div className="text-lg font-bold font-display text-[#1D4ED8] tabular-nums">{progress.percentage}%</div>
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
            <input id="sp-email" value={currentStudentProfile?.email || account?.email || ''} disabled className={`${inputClass} opacity-75`} />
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
            <select id="sp-gender" value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
              <option value="">Prefer not to say</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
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
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Security & Change Password Card */}
      <div className="bg-white border border-[#DCE7F7] rounded-2xl p-6 space-y-5 shadow-xs">
        <div className="flex items-start gap-3 pb-4 border-b border-[#E5EEFA]">
          <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <KeyRound className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F274A]">
              Security &amp; Change Password
            </h3>
            <p className="text-xs text-[#526F99] mt-0.5">
              Update the password you use to sign in to your SMIT Edu student portal.
            </p>
          </div>
        </div>

        {pwError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{pwError}</span>
          </div>
        )}

        {pwSuccess && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{pwSuccess}</span>
          </div>
        )}

        {hasPasswordProvider ? (
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label htmlFor="sp-curr-pw" className={labelClass}>Current Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="sp-curr-pw"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className={`${inputClass} pl-9 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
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
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8+ chars (Aa1...)"
                    className={`${inputClass} pl-9 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="sp-confirm-pw" className={labelClass}>Re-enter New Password</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sp-confirm-pw"
                    type={showNew ? 'text' : 'password'}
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
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Forgot current password? Send reset link
              </button>
              <button type="submit" disabled={pwSaving} className={btnEmeraldClass}>
                <KeyRound className="w-4 h-4" />
                {pwSaving ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] p-4">
            <div className="text-xs text-[#476285] leading-relaxed">
              You are signed in with <strong>Google</strong>. Want to also set a password for email sign-in?
            </div>
            <button
              type="button"
              disabled={pwSaving}
              onClick={handleSendResetEmail}
              className={`${btnSecondaryClass} shrink-0`}
            >
              <Mail className="w-4 h-4 text-[#1D4ED8]" />
              {pwSaving ? 'Sending…' : 'Send Password Setup Email'}
            </button>
          </div>
        )}
      </div>

      {/* Student Backup & Offline Archive Card */}
      <div className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-2xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <HardDriveDownload className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">
                Personal Backup &amp; Offline Archive
              </h3>
              <p className="text-xs text-[#526F99] mt-0.5">
                Auto-saved copy of your profile, class assignments, submissions, grades, announcements, and form records.
              </p>
            </div>
          </div>
          <span className="font-mono text-[10.5px] font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 rounded-lg">
            Auto-Backup Active
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Assignments', val: studentBackupStats.assignments },
            { label: 'My Submissions', val: studentBackupStats.submissions },
            { label: 'Announcements', val: studentBackupStats.announcements },
            { label: 'Forms', val: studentBackupStats.forms },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-[#E5EEFA] bg-[#F8FBFF] px-3 py-2.5">
              <div className="text-[11px] font-medium text-[#526F99]">{item.label}</div>
              <div className="font-display text-lg font-bold text-[#0F274A] tabular-nums mt-0.5">
                {item.val}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#526F99]">
            {latestStudentBackup
              ? `Latest local auto-backup: ${formatDateTime(latestStudentBackup.createdAt)}`
              : 'Auto-backup snapshot is saved locally on this device.'}
          </div>
          <button
            type="button"
            onClick={downloadStudentBackup}
            className={btnEmeraldClass}
          >
            <Download className="w-4 h-4" />
            Download My Backup (.json)
          </button>
        </div>
      </div>

      <ImageLightbox
        open={lightboxOpen}
        src={avatarUrl}
        title={fullName || 'My Photo'}
        subtitle={currentStudentProfile?.studentId}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}
