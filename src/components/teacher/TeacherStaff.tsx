import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  UserX,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { filterVisibleStaffAdmins, formatShortDate } from '../../utils/academicLogic';
import { generateStrongPassword, validatePasswordStrength } from '../../utils/security';
import type { StaffAdmin } from '../../types/academic';
import {
  Avatar,
  btnEmeraldClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
  Modal,
  PillSelect,
  SectionTabBar,
  SectionTabButton,
  StatusBadge,
} from '../ui/Primitives';

const FIREBASE_AUTH_USERS_URL =
  'https://console.firebase.google.com/project/diesel-answer-54wsx/authentication/users';

const ROLE_LABELS: Record<StaffAdmin['staffRole'], string> = {
  admin: 'Full Admin',
  co_instructor: 'Co-Instructor',
  assistant: 'Teaching Assistant',
};

export function TeacherStaff() {
  const {
    staffAdmins,
    account,
    mode,
    addStaffAdmin,
    updateStaffAdmin,
    removeStaffAdmin,
    requestPasswordReset,
  } = useCampus();

  const [activeTab, setActiveTab] = useState<'directory' | 'direct_login'>('directory');
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [skipVerificationEmail, setSkipVerificationEmail] = useState(true);
  const [title, setTitle] = useState('');
  const [staffRole, setStaffRole] = useState<StaffAdmin['staffRole']>('admin');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailAlreadyInUse, setEmailAlreadyInUse] = useState(false);
  const [resettingEmail, setResettingEmail] = useState<string | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [createdResult, setCreatedResult] = useState<{
    staffName: string;
    staffEmail: string;
    passwordShown?: string;
    createdNewAuth: boolean;
    passwordApplied: boolean;
    resetEmailSent: boolean;
    verificationEmailSent: boolean;
    isPreview: boolean;
  } | null>(null);
  const passwordStrength = useMemo(() => validatePasswordStrength(password), [password]);

  const visibleStaff = useMemo(() => filterVisibleStaffAdmins(staffAdmins), [staffAdmins]);

  const summary = useMemo(() => {
    const active = visibleStaff.filter((s) => s.status === 'active').length;
    const fullAdmins = visibleStaff.filter((s) => s.staffRole === 'admin' && s.status === 'active').length;
    return {
      total: visibleStaff.length,
      active,
      fullAdmins,
    };
  }, [visibleStaff]);

  const resetFormFields = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setSkipVerificationEmail(true);
    setTitle('');
    setStaffRole('admin');
    setErrorMsg(null);
    setEmailAlreadyInUse(false);
    setCreatedResult(null);
    setCopiedCreds(false);
  };

  const openAddModal = () => {
    resetFormFields();
    setModalOpen(true);
  };

  const handleGeneratePassword = () => {
    setPassword(generateStrongPassword(12));
    setShowPassword(true);
  };

  const handleSendReset = async (targetEmail: string) => {
    setResettingEmail(targetEmail);
    try {
      await requestPasswordReset(targetEmail);
    } finally {
      setResettingEmail(null);
    }
  };

  const handleCopyCredentials = async (targetEmail: string, targetPassword?: string) => {
    const text = targetPassword
      ? `Admin Login Email: ${targetEmail}\nPassword: ${targetPassword}\nLogin URL: ${window.location.origin}/admin`
      : `Admin Login Email: ${targetEmail}\nLogin URL: ${window.location.origin}/admin`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      window.setTimeout(() => setCopiedCreds(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setEmailAlreadyInUse(false);
    setSubmitting(true);
    try {
      const exactPassword = password;
      const res = await addStaffAdmin({
        fullName,
        email,
        password: exactPassword || undefined,
        title,
        staffRole,
        skipVerificationEmail,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not add staff admin.');
        setEmailAlreadyInUse(Boolean(res.emailAlreadyInUse));
      } else {
        setCreatedResult({
          staffName: res.staffName || fullName.trim(),
          staffEmail: res.staffEmail || email.trim().toLowerCase(),
          passwordShown: res.passwordApplied ? exactPassword : undefined,
          createdNewAuth: Boolean(res.createdNewAuth),
          passwordApplied: Boolean(res.passwordApplied),
          resetEmailSent: Boolean(res.resetEmailSent),
          verificationEmailSent: Boolean(res.verificationEmailSent),
          isPreview: mode !== 'firebase',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Classic Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
          Staff &amp; Multi-Admin Access
        </h2>

        <button type="button" onClick={openAddModal} className={btnEmeraldClass}>
          <Plus className="w-4 h-4" />
          Add Admin / Staff
        </button>
      </div>

      {/* Section Tabs */}
      <SectionTabBar ariaLabel="Staff management tabs">
        <SectionTabButton
          active={activeTab === 'directory'}
          onClick={() => setActiveTab('directory')}
          icon={Users}
          label="Staff Directory"
          count={visibleStaff.length}
        />
        <SectionTabButton
          active={activeTab === 'direct_login'}
          onClick={() => {
            resetFormFields();
            setActiveTab('direct_login');
          }}
          icon={KeyRound}
          label="Direct Login Setup"
        />
      </SectionTabBar>

      {activeTab === 'direct_login' ? (
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5 max-w-2xl">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F274A]">
                Create Direct Admin Login (No Gmail Inbox Needed)
              </h3>
              <p className="mt-1 text-xs text-[#526F99] leading-relaxed">
                Creates an encrypted login account directly inside <strong>Firebase Authentication</strong> and grants full Admin Panel access right away — no email confirmation link required. Passwords are never saved in plain text in Firestore.
              </p>
            </div>
            <a
              href={FIREBASE_AUTH_USERS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnSecondaryClass} shrink-0 text-xs`}
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Firebase Users</span>
            </a>
          </div>

          {createdResult ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2.5 text-xs text-[#0F274A]">
                <div className="flex items-center gap-2 font-bold text-[#1D4ED8] text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{createdResult.staffName} ready for direct login</span>
                </div>
                <div className="bg-white border border-[#DCE7F7] rounded-lg p-3 space-y-1 font-mono text-[11.5px]">
                  <div><span className="text-[#526F99]">Email:</span> {createdResult.staffEmail}</div>
                  {createdResult.passwordShown ? (
                    <div><span className="text-[#526F99]">Password:</span> {createdResult.passwordShown}</div>
                  ) : null}
                  <div><span className="text-[#526F99]">Login URL:</span> {window.location.origin}/admin</div>
                </div>
                {createdResult.isPreview ? (
                  <p className="text-[11.5px] text-[#476285]">
                    Preview workspace mode: sign into the live Firebase Admin Portal to create real Firebase Authentication credentials.
                  </p>
                ) : createdResult.createdNewAuth && createdResult.passwordApplied ? (
                  <p className="text-[11.5px] text-[#15803D] font-medium">
                    Done! Open <strong>/admin</strong> on any device and sign in right now with this exact email and password — no email message needed.
                  </p>
                ) : (
                  <p className="text-[11.5px] text-[#92400E] font-medium">
                    This email already existed in Firebase Auth, so its previous password remains active. Use Firebase Users above if you need to replace it without an inbox.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyCredentials(createdResult.staffEmail, createdResult.passwordShown)
                  }
                  className={btnSecondaryClass}
                >
                  {copiedCreds ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCreds ? 'Copied!' : 'Copy Credentials'}</span>
                </button>
                <button type="button" onClick={resetFormFields} className={btnEmeraldClass}>
                  Create Another Admin
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAdd} className="space-y-4">
              {errorMsg && (
                <div className="space-y-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  {emailAlreadyInUse && (
                    <div className="ml-6 flex flex-wrap gap-2">
                      <a
                        href={FIREBASE_AUTH_USERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#FCA5A5] text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Firebase Auth Users</span>
                      </a>
                      {email.trim() && (
                        <button
                          type="button"
                          disabled={resettingEmail === email.trim().toLowerCase()}
                          onClick={() => void handleSendReset(email.trim().toLowerCase())}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#FCA5A5] text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-60"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Send Reset Email</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="dl-name" className={labelClass}>Full Name *</label>
                  <input
                    id="dl-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Sir Shaheer Hussain"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dl-email" className={labelClass}>Login Email *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="dl-email"
                      type="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="co-admin@example.com"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="dl-role" className={labelClass}>Staff Role</label>
                  <PillSelect
                    id="dl-role"
                    icon={UserCog}
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as StaffAdmin['staffRole'])}
                    className="w-full"
                  >
                    <option value="admin">Full Admin</option>
                    <option value="co_instructor">Co-Instructor</option>
                    <option value="assistant">Teaching Assistant</option>
                  </PillSelect>
                </div>
                <div>
                  <label htmlFor="dl-title" className={labelClass}>Designation / Title</label>
                  <input
                    id="dl-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Co-Admin Instructor"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="dl-pass" className="block text-xs font-semibold text-[#1E3A6B]">
                    Direct Login Password {mode === 'firebase' ? '*' : '(Optional in Preview)'}
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Generate Strong</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="dl-pass"
                    type={showPassword ? 'text' : 'password'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Example: CampusPass12"
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B82A3] hover:text-[#0F274A] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {password.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                    {passwordStrength.valid ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Strong password ready
                      </span>
                    ) : (
                      <span className="font-medium text-[#B45309]">
                        {passwordStrength.errors[0]}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#39557D] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={skipVerificationEmail}
                  onChange={(e) => setSkipVerificationEmail(e.target.checked)}
                  className="mt-0.5 rounded border-[#C7D7EE] text-[#1D4ED8]"
                />
                <span>
                  Skip sending verification email (recommended when this email does not have a Gmail inbox — login works immediately).
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#E5EEFA]">
                <button type="submit" disabled={submitting} className={btnEmeraldClass}>
                  <KeyRound className="w-4 h-4" />
                  <span>{submitting ? 'Saving Login…' : 'Save Admin Login Directly'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-3 bg-white border border-[#DCE7F7] rounded-xl divide-x divide-[#E5EEFA] shadow-xs">
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Total Staff</div>
          <div className="mt-1 font-display text-xl font-bold text-[#0F274A] tabular-nums">
            {summary.total}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Active Admins</div>
          <div className="mt-1 font-display text-xl font-bold text-[#1D4ED8] tabular-nums">
            {summary.active}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-[#526F99]">Full Privileges</div>
          <div className="mt-1 font-display text-xl font-bold text-[#0F274A] tabular-nums">
            {summary.fullAdmins}
          </div>
        </div>
      </div>

      {/* Desktop Staff Directory Table */}
      <div className="hidden md:block bg-white border border-[#DCE7F7] rounded-xl overflow-hidden shadow-xs">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#FFFFFF] border-b border-[#E5EEFA] text-[11px] font-semibold text-[#526F99]">
              <th className="py-3 px-5">Admin / Instructor</th>
              <th className="py-3 px-4">Role &amp; Title</th>
              <th className="py-3 px-4">Added</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5EEFA] text-sm">
            {visibleStaff.map((member) => {
              const isSelf = account?.email.toLowerCase() === member.email.toLowerCase();
              const isLockedOwner = Boolean(member.isOwner);
              return (
                <tr key={member.id} className="hover:bg-[#F5F9FF] transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={member.fullName} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#0F274A] truncate">{member.fullName}</span>
                          {isLockedOwner && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-mono font-semibold text-[#1D4ED8]">
                              <ShieldCheck className="w-3 h-3" /> Owner
                            </span>
                          )}
                          {isSelf && (
                            <span className="text-[10.5px] font-mono text-[#0284C7]">· You</span>
                          )}
                        </div>
                        <div className="text-xs text-[#526F99] truncate">{member.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-xs font-semibold text-[#0F274A]">
                      {ROLE_LABELS[member.staffRole]}
                    </div>
                    <div className="text-[11px] text-[#526F99]">{member.title}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#526F99] font-mono whitespace-nowrap">
                    {formatShortDate(member.createdAt)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <StatusBadge status={member.status} />
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    {isLockedOwner ? (
                      <span className="inline-flex items-center gap-1 text-xs text-[#6B82A3]">
                        <Lock className="w-3.5 h-3.5" /> Protected
                      </span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        {mode === 'firebase' && (
                          <button
                            type="button"
                            disabled={resettingEmail === member.email}
                            onClick={() => void handleSendReset(member.email)}
                            title="Send password reset link"
                            aria-label={`Send password reset link to ${member.fullName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C7D7EE] text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer disabled:opacity-60"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{resettingEmail === member.email ? 'Sending…' : 'Reset'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void updateStaffAdmin({
                              ...member,
                              status: member.status === 'active' ? 'inactive' : 'active',
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C7D7EE] text-[#0F274A] hover:bg-[#EFF6FF] cursor-pointer"
                        >
                          {member.status === 'active' ? (
                            <>
                              <UserX className="w-3.5 h-3.5 text-[#D97706]" />
                              <span>Suspend</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-[#15803D]" />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void removeStaffAdmin(member)}
                            aria-label={`Remove ${member.fullName}`}
                            className="p-1.5 rounded-lg text-[#526F99] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Staff Card List */}
      <div className="md:hidden space-y-3">
        {visibleStaff.map((member) => {
          const isSelf = account?.email.toLowerCase() === member.email.toLowerCase();
          const isLockedOwner = Boolean(member.isOwner);
          return (
            <div key={member.id} className="bg-white border border-[#DCE7F7] rounded-xl p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={member.fullName} size="sm" />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#0F274A] truncate">{member.fullName}</div>
                    <div className="text-xs text-[#526F99] truncate">{member.email}</div>
                  </div>
                </div>
                <StatusBadge status={member.status} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5EEFA] text-xs">
                <span className="text-[#39557D] font-medium">
                  {ROLE_LABELS[member.staffRole]} · {member.title}
                </span>
                {!isLockedOwner && (
                  <div className="flex items-center gap-2">
                    {mode === 'firebase' && (
                      <button
                        type="button"
                        disabled={resettingEmail === member.email}
                        onClick={() => void handleSendReset(member.email)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#C7D7EE] text-[#1D4ED8] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void updateStaffAdmin({
                          ...member,
                          status: member.status === 'active' ? 'inactive' : 'active',
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-[#C7D7EE] text-[#0F274A] font-semibold cursor-pointer"
                    >
                      {member.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => void removeStaffAdmin(member)}
                        aria-label={`Remove ${member.fullName}`}
                        className="p-1.5 rounded-md text-[#DC2626] bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}

      {/* Add Admin Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={createdResult ? 'Admin Access Ready' : 'Add New Staff Admin'}
        subtitle={
          createdResult
            ? 'Share these exact login instructions with the new administrator.'
            : 'New admins share full access to students, assignments, submissions, and forms across your classes.'
        }
        maxWidth="max-w-lg"
      >
        {createdResult ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2.5 text-xs text-[#0F274A]">
              <div className="flex items-center gap-2 font-bold text-[#1D4ED8] text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{createdResult.staffName} added to Admin Staff</span>
              </div>
              <div className="bg-white border border-[#DCE7F7] rounded-lg p-3 space-y-1 font-mono text-[11.5px]">
                <div><span className="text-[#526F99]">Email:</span> {createdResult.staffEmail}</div>
                {createdResult.passwordShown ? (
                  <div><span className="text-[#526F99]">Password:</span> {createdResult.passwordShown}</div>
                ) : null}
                <div><span className="text-[#526F99]">Login URL:</span> {window.location.origin}/admin</div>
              </div>
              {createdResult.isPreview ? (
                <p className="text-[11.5px] text-[#476285]">
                  Preview workspace mode: real login credentials are only created when signed into live Firebase mode.
                </p>
              ) : createdResult.createdNewAuth && createdResult.passwordApplied ? (
                <p className="text-[11.5px] text-[#15803D] font-medium">
                  Account &amp; password created! This admin can sign in on <strong>/admin</strong> right now using the exact email and password above.
                  {createdResult.verificationEmailSent ? ' A verification email was also sent to their inbox.' : ''}
                </p>
              ) : (
                <p className="text-[11.5px] text-[#92400E] font-medium">
                  This email already had an existing Firebase account, so the old password stays active (a new password cannot overwrite an existing account directly).
                  {createdResult.resetEmailSent
                    ? ' We sent a password reset link to their inbox so they can set a new password right away.'
                    : ' They can sign in with Google or use "Forgot password?" on /admin.'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#E5EEFA]">
              <button
                type="button"
                onClick={() =>
                  void handleCopyCredentials(createdResult.staffEmail, createdResult.passwordShown)
                }
                className={btnSecondaryClass}
              >
                {copiedCreds ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCreds ? 'Copied!' : 'Copy Details'}</span>
              </button>
              <button type="button" onClick={() => setModalOpen(false)} className={btnEmeraldClass}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAdd} className="space-y-4">
            {errorMsg && (
              <div className="space-y-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {emailAlreadyInUse && email.trim() && (
                  <div className="ml-6 flex flex-wrap gap-2">
                    <a
                      href={FIREBASE_AUTH_USERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#FCA5A5] text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Firebase Auth Users</span>
                    </a>
                    <button
                      type="button"
                      disabled={resettingEmail === email.trim().toLowerCase()}
                      onClick={() => void handleSendReset(email.trim().toLowerCase())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#FCA5A5] text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {resettingEmail === email.trim().toLowerCase()
                          ? 'Sending Reset Link…'
                          : 'Send Password Reset Email'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="stf-name" className={labelClass}>Full Name *</label>
              <input
                id="stf-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Sir Shaheer Hussain"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="stf-email" className={labelClass}>Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#526F99] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="stf-email"
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="co-admin@smit.edu"
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="stf-role" className={labelClass}>Staff Role</label>
                <PillSelect
                  id="stf-role"
                  icon={UserCog}
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as StaffAdmin['staffRole'])}
                  className="w-full"
                >
                  <option value="admin">Full Admin</option>
                  <option value="co_instructor">Co-Instructor</option>
                  <option value="assistant">Teaching Assistant</option>
                </PillSelect>
              </div>

              <div>
                <label htmlFor="stf-title" className={labelClass}>Designation / Title</label>
                <input
                  id="stf-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Co-Admin Instructor"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="stf-pass" className="block text-xs font-semibold text-[#1E3A6B]">
                  Initial Login Password {mode === 'firebase' ? '*' : '(Optional in Preview)'}
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Generate Strong</span>
                </button>
              </div>
              <div className="relative">
                <input
                  id="stf-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Example: CampusPass12"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B82A3] hover:text-[#0F274A] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                  {passwordStrength.valid ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Strong password ready
                    </span>
                  ) : (
                    <span className="font-medium text-[#B45309]">
                      {passwordStrength.errors[0]}
                    </span>
                  )}
                </div>
              )}
              <p className="mt-1 text-[11px] text-[#526F99]">
                8+ characters with uppercase, lowercase, and a number. Newly created admins can sign in immediately on <strong>/admin</strong> using this exact email and password. If the email already exists in Firebase, a password reset link will be sent instead.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5EEFA]">
              <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>
                Cancel
              </button>
              <button type="submit" disabled={submitting} className={btnEmeraldClass}>
                {submitting ? 'Creating Admin…' : 'Create & Grant Access'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
