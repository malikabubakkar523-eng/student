import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Hash,
  ImagePlus,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { fileToCompressedDataUrl } from '../../utils/imageUpload';
import { validatePasswordStrength } from '../../utils/security';
import {
  Avatar,
  btnEmeraldClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
} from '../ui/Primitives';

interface AddStudentPageProps {
  onCancel: () => void;
  onCreated: () => void;
}

const STEPS = [
  { id: 1, title: 'Student Details', subtitle: 'Basic info & cohort' },
  { id: 2, title: 'Profile Photo', subtitle: 'Optional image' },
  { id: 3, title: 'Security', subtitle: 'Login password' },
] as const;

export function AddStudentPage({ onCancel, onCreated }: AddStudentPageProps) {
  const { students, mode, provisionStudentAccount, pushToast } = useCampus();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 — Student Details (all blank, 100% manual typing)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [session, setSession] = useState('');
  const [batchName, setBatchName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [phone, setPhone] = useState('');

  // Step 2 — Optional Profile Image
  const [avatarUrl, setAvatarUrl] = useState('');

  // Step 3 — Security Credentials
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const validateStep1 = (): string | null => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) return 'Please enter the student full name.';
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return 'Please enter a valid email address.';
    }
    if (students.some((s) => s.email.toLowerCase() === cleanEmail)) {
      return 'A student with this email address already exists.';
    }
    if (!session.trim()) return 'Please enter the student session.';
    if (!batchName.trim()) return 'Please enter the student batch.';
    if (!rollNumber.trim()) return 'Please enter the SMIT roll number.';
    if (students.some((s) => s.studentId.toLowerCase() === rollNumber.trim().toLowerCase())) {
      return 'This SMIT roll number is already assigned to another student.';
    }
    if (!phone.trim()) return 'Please enter the phone number.';
    return null;
  };

  const handleNext = () => {
    setError('');
    if (step === 1) {
      const msg = validateStep1();
      if (msg) {
        setError(msg);
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
    }
  };

  const handleBack = () => {
    setError('');
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 480, 0.8);
      setAvatarUrl(dataUrl);
      setError('');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Could not read that image. Please choose a valid JPG, PNG, WebP, or GIF.',
        'error'
      );
    }
    e.target.value = '';
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const step1Error = validateStep1();
    if (step1Error) {
      setStep(1);
      setError(step1Error);
      return;
    }
    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      setError(strength.errors[0] || 'Please choose a stronger password (8+ chars, uppercase, lowercase, and a number).');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Re-enter Password do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await provisionStudentAccount({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        session: session.trim(),
        batchName: batchName.trim(),
        studentId: rollNumber.trim().toUpperCase(),
        whatsapp: phone.trim(),
        avatarUrl: avatarUrl.trim(),
        password,
      });
      if (!res.ok) {
        setError(res.error || 'Could not create student account.');
        return;
      }
      onCreated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE7F7]">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onCancel} className={`${btnSecondaryClass} shrink-0`}>
            <ArrowLeft className="w-4 h-4" />
            Students
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A] truncate">
              Add New Student
            </h2>
          </div>
        </div>
        <span className="text-[11px] font-mono font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 rounded-md shrink-0 self-start sm:self-auto">
          Step {step} of 3
        </span>
      </div>

      {/* Stepper Indicator */}
      <nav aria-label="Student creation steps" className="grid grid-cols-3 gap-2 sm:gap-3">
        {STEPS.map((item) => {
          const isCompleted = step > item.id;
          const isActive = step === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id < step) {
                  setError('');
                  setStep(item.id as 1 | 2 | 3);
                }
              }}
              disabled={item.id > step}
              className={`flex items-center gap-2.5 sm:gap-3 p-3 rounded-xl border text-left transition-all ${
                isActive
                  ? 'bg-white border-[#2563EB] shadow-[0_4px_14px_rgba(37,99,235,0.10)]'
                  : isCompleted
                  ? 'bg-[#EFF6FF]/70 border-[#BFDBFE] cursor-pointer hover:bg-[#EFF6FF]'
                  : 'bg-[#FFFFFF] border-[#DCE7F7] opacity-70 cursor-default'
              }`}
            >
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  isCompleted
                    ? 'bg-[#16A34A] text-white'
                    : isActive
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white border border-[#C7D7EE] text-[#526F99]'
                }`}
              >
                {isCompleted ? <Check className="w-4 h-4" /> : item.id}
              </div>
              <div className="min-w-0">
                <div
                  className={`text-xs font-bold truncate ${
                    isActive ? 'text-[#1D4ED8]' : 'text-[#0F274A]'
                  }`}
                >
                  {item.title}
                </div>
                <div className="hidden sm:block text-[11px] text-[#526F99] truncate">
                  {item.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Main Step Card */}
      <form
        onSubmit={handleCreateStudent}
        className="bg-white border border-[#DCE7F7] rounded-2xl overflow-hidden shadow-xs"
      >
        <div className="h-1.5 bg-[#1D4ED8]" />

        <div className="p-6 sm:p-8 space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1 — Student Details */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F274A]">
                  1. Student Information
                </h3>
                <p className="text-xs text-[#526F99] mt-0.5">
                  Enter the student&apos;s personal details, session, batch, and SMIT roll number.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="add-stu-name" className={labelClass}>
                    Student Name <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Muhammad Bilal Ahmed"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-stu-email" className={labelClass}>
                    Email Address <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g., student@gmail.com"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-stu-session" className={labelClass}>
                    Student Session <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <CalendarDays className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-session"
                      type="text"
                      value={session}
                      onChange={(e) => setSession(e.target.value)}
                      placeholder="e.g., 2026–2027 · Morning"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-stu-batch" className={labelClass}>
                    Student Batch <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <Layers className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-batch"
                      type="text"
                      value={batchName}
                      onChange={(e) => setBatchName(e.target.value)}
                      placeholder="e.g., Batch 5"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-stu-roll" className={labelClass}>
                    SMIT Roll Number <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-roll"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="e.g., SMIT-WMA-1209"
                      className={`${inputClass} pl-9 font-mono uppercase placeholder:normal-case`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-stu-phone" className={labelClass}>
                    Phone Number <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g., +92 300 1234567"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 — Optional Profile Image */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F274A]">
                  2. Profile Image (Optional)
                </h3>
                <p className="text-xs text-[#526F99] mt-0.5">
                  Upload a photo for {fullName || 'this student'}, or click Next to skip this step.
                </p>
              </div>

              <div className="rounded-2xl border-2 border-dashed border-[#C7D7EE] bg-[#FFFFFF] p-8 flex flex-col items-center text-center gap-4">
                <Avatar src={avatarUrl} name={fullName || 'Student'} size="xl" />
                <div>
                  <div className="text-sm font-bold text-[#0F274A]">{fullName}</div>
                  <div className="text-xs text-[#526F99] font-mono mt-0.5">
                    {rollNumber.toUpperCase()} · {batchName.trim()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <label className={`${btnEmeraldClass} cursor-pointer`}>
                    <ImagePlus className="w-4 h-4" />
                    <span>{avatarUrl ? 'Change Photo' : 'Upload Profile Image'}</span>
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
                      className={`${btnSecondaryClass} text-[#DC2626] border-[#FECACA] hover:bg-[#FEF2F2]`}
                    >
                      <Trash2 className="w-4 h-4" />
                      Remove
                    </button>
                  )}
                </div>

                <p className="text-[11.5px] text-[#526F99] max-w-sm">
                  Optional step: you can continue without uploading a photo. Supported formats: JPG, PNG, or WebP.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3 — Security & Password Setup */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F274A]">
                  3. Security &amp; Portal Password
                </h3>
                <p className="text-xs text-[#526F99] mt-0.5">
                  Set the login password for this student&apos;s SMIT Edu portal account.
                </p>
              </div>

              {/* Compact Review Strip */}
              <div className="rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] p-4 flex flex-wrap items-center gap-3.5">
                <Avatar src={avatarUrl} name={fullName || 'Student'} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#0F274A] truncate">{fullName}</div>
                  <div className="text-xs text-[#476285] truncate">{email.trim().toLowerCase()}</div>
                  <div className="mt-1 text-[11px] font-mono text-[#1D4ED8] flex flex-wrap gap-x-2">
                    <span>{rollNumber.trim().toUpperCase()}</span>
                    <span>·</span>
                    <span>{batchName.trim()}</span>
                    <span>·</span>
                    <span>{session.trim()}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="add-stu-pass" className={labelClass}>
                    Password <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="8+ chars (Aa1...)"
                      className={`${inputClass} pl-9 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="add-stu-repass" className={labelClass}>
                    Re-enter Password <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="add-stu-repass"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className={`${inputClass} pl-9 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {password && (() => {
                const s = validatePasswordStrength(password);
                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#526F99] font-medium">Password strength</span>
                      <span className={`font-semibold ${s.valid ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                        {s.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 h-1.5">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`rounded-full transition-colors ${
                            s.score >= lvl
                              ? s.valid
                                ? 'bg-[#16A34A]'
                                : 'bg-[#F59E0B]'
                              : 'bg-[#DCE7F7]'
                          }`}
                        />
                      ))}
                    </div>
                    {!s.valid && (
                      <p className="text-[11px] text-[#B45309]">{s.errors.join(' ')}</p>
                    )}
                  </div>
                );
              })()}

              <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 flex items-start gap-2.5 text-xs text-[#1E3A6B] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <div>
                  {mode === 'firebase' ? (
                    <>
                      This creates a real Firebase Auth login using the email and password above while keeping your admin session signed in. The student can also sign in with <strong>Continue with Google</strong> if their Google email matches <strong>{email.trim().toLowerCase()}</strong>, and can change their password anytime inside their Profile.
                    </>
                  ) : (
                    <>
                      Preview Mode: the student record is saved locally. When signed into the live Admin Portal, this step also provisions real Firebase Auth credentials.
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-3 pt-5 border-t border-[#E5EEFA]">
            {step === 1 ? (
              <button type="button" onClick={onCancel} className={btnSecondaryClass}>
                Cancel
              </button>
            ) : (
              <button type="button" onClick={handleBack} disabled={saving} className={btnSecondaryClass}>
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            )}

            {step < 3 ? (
              <button key="btn-next" type="button" onClick={handleNext} className={btnEmeraldClass}>
                <span>{step === 2 && !avatarUrl ? 'Skip & Next' : 'Next'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button key="btn-submit" type="submit" disabled={saving} className={btnEmeraldClass}>
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? 'Creating Account…' : 'Create Student Account'}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
