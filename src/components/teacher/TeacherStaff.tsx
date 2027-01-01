import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { filterVisibleStaffAdmins, formatShortDate } from '../../utils/academicLogic';
import { validatePasswordStrength } from '../../utils/security';
import type { StaffAdmin } from '../../types/academic';
import {
  Avatar,
  btnEmeraldClass,
  btnSecondaryClass,
  inputClass,
  labelClass,
  Modal,
  PillSelect,
  StatusBadge,
} from '../ui/Primitives';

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
  } = useCampus();

  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [title, setTitle] = useState('');
  const [staffRole, setStaffRole] = useState<StaffAdmin['staffRole']>('admin');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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

  const openAddModal = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setTitle('');
    setStaffRole('admin');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await addStaffAdmin({
        fullName,
        email,
        password: password.trim() || undefined,
        title,
        staffRole,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not add staff admin.');
      } else {
        setModalOpen(false);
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

      {/* Add Admin Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New Staff Admin"
        subtitle="New admins share full access to students, assignments, submissions, and forms across your classes."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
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
            <label htmlFor="stf-pass" className={labelClass}>
              Initial Login Password {mode === 'firebase' ? '(Required for new accounts, strong password)' : '(Optional in Preview)'}
            </label>
            <div className="relative">
              <input
                id="stf-pass"
                type={showPassword ? 'text' : 'password'}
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
              Must be 8+ characters with at least 1 uppercase letter, 1 lowercase letter, and 1 number. New accounts receive a verification email link before signing into /admin (or they can use Sign in with Google if already linked).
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
      </Modal>
    </div>
  );
}
