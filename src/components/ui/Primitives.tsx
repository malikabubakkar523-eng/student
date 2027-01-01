import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Info,
  X,
  ZoomIn,
} from 'lucide-react';
import type { ToastMessage } from '../../context/CampusContext';
import type { NotificationItem } from '../../types/academic';

export function BrandMark({
  compact = false,
  inverted = false,
  alwaysRenderLabel = false,
  labelRef,
}: {
  compact?: boolean;
  inverted?: boolean;
  alwaysRenderLabel?: boolean;
  labelRef?: React.Ref<HTMLSpanElement>;
}) {
  return (
    <div className="flex items-center min-w-0 overflow-hidden">
      <div
        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-[0_4px_12px_-2px_rgba(0,91,255,0.34)] ${
          inverted ? 'bg-white text-[#005BFF]' : 'bg-gradient-to-br from-[#0062FF] to-[#004AE0] text-white'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3L3 8l9 5 9-5-9-5z" />
          <path d="M6 10.5v5.2c0 .6.4 1.2 1 1.5 3.1 1.7 6.9 1.7 10 0 .6-.3 1-.9 1-1.5v-5.2" />
        </svg>
      </div>
      {(alwaysRenderLabel || !compact) && (
        <span
          ref={labelRef}
          className={`font-display text-[19px] font-bold tracking-tight whitespace-nowrap overflow-hidden ml-2.5 ${
            inverted ? 'text-white' : 'text-[#0B2447]'
          }`}
        >
          SMIT{' '}
          <span className={inverted ? 'text-white/90' : 'text-[#005BFF]'}>Edu</span>
        </span>
      )}
    </div>
  );
}

export function Avatar({
  src,
  name,
  size = 'md',
  shape = 'rounded',
  tone = 'soft',
  onClick,
}: {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'rounded' | 'circle';
  tone?: 'soft' | 'solid';
  onClick?: () => void;
}) {
  const [errored, setErrored] = useState(false);
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'SE';

  const sizeClass = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-11 h-11 text-sm',
    xl: 'w-16 h-16 text-lg',
  }[size];

  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-lg';
  const toneClass =
    tone === 'solid'
      ? 'bg-gradient-to-br from-[#0062FF] to-[#004AE0] text-white border-[#005BFF] shadow-[0_3px_10px_-2px_rgba(0,91,255,0.4)]'
      : 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]';

  if (!src || errored) {
    const inner = (
      <div
        className={`${sizeClass} ${radiusClass} ${toneClass} font-bold flex items-center justify-center shrink-0 select-none border`}
        aria-hidden={!onClick}
      >
        {initials}
      </div>
    );
    if (!onClick) return inner;
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`View photo of ${name}`}
        className={`shrink-0 ${radiusClass} focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer`}
      >
        {inner}
      </button>
    );
  }

  if (!onClick) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className={`${sizeClass} ${radiusClass} object-cover bg-[#EFF6FF] border border-[#DCE7F7] shrink-0`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Enlarge photo of ${name}`}
      className={`group relative shrink-0 ${radiusClass} overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer`}
    >
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className={`${sizeClass} ${radiusClass} object-cover bg-[#EFF6FF] border border-[#DCE7F7] transition-transform duration-200 group-hover:scale-105`}
      />
      <span className="pointer-events-none absolute inset-0 bg-[#0F274A]/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        <ZoomIn className="w-3.5 h-3.5 text-white" />
      </span>
    </button>
  );
}

export function ImageLightbox({
  open,
  src,
  title,
  subtitle,
  onClose,
}: {
  open: boolean;
  src?: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const initials =
    title
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'SE';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8 bg-[#08142B]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md bg-white border border-[#DCE7F7] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E5EEFA] bg-[#FFFFFF]">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-[#0F274A] truncate">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-[11px] font-mono text-[#526F99] truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image preview"
            className="p-1.5 rounded-lg text-[#476285] hover:text-[#0F274A] hover:bg-[#EFF6FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 flex items-center justify-center bg-[#FFFFFF]">
          {src ? (
            <img
              src={src}
              alt={title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[65vh] object-contain rounded-xl border border-[#DCE7F7] bg-white"
            />
          ) : (
            <div className="w-56 h-56 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] font-display text-5xl font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type StatusTone =
  | 'submitted'
  | 'approved'
  | 'reviewed'
  | 'published'
  | 'active'
  | 'live'
  | 'pending'
  | 'pending_review'
  | 'waiting'
  | 'scheduled'
  | 'late'
  | 'revision_requested'
  | 'overdue'
  | 'draft'
  | 'archived'
  | 'closed'
  | 'completed'
  | 'inactive'
  | 'graduated';

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  submitted: { label: 'Submitted', className: 'bg-[#DBEAFE] text-[#1D4ED8]' },
  approved: { label: 'Approved', className: 'bg-[#DCFCE7] text-[#15803D]' },
  reviewed: { label: 'Reviewed', className: 'bg-[#E0F2FE] text-[#0369A1]' },
  published: { label: 'Published', className: 'bg-[#DBEAFE] text-[#1D4ED8]' },
  active: { label: 'Active', className: 'bg-[#DBEAFE] text-[#1D4ED8]' },
  live: { label: 'Live Now', className: 'bg-[#DCFCE7] text-[#15803D]' },
  pending: { label: 'Pending', className: 'bg-[#FEF3C7] text-[#B45309]' },
  pending_review: { label: 'Pending Review', className: 'bg-[#FEF3C7] text-[#B45309]' },
  waiting: { label: 'Waiting', className: 'bg-[#FEF3C7] text-[#B45309]' },
  scheduled: { label: 'Scheduled', className: 'bg-[#E0E7FF] text-[#4338CA]' },
  late: { label: 'Late', className: 'bg-[#FFEDD5] text-[#C2410C]' },
  revision_requested: { label: 'Revision Needed', className: 'bg-[#FFEDD5] text-[#C2410C]' },
  overdue: { label: 'Overdue', className: 'bg-[#FEE2E2] text-[#B91C1C]' },
  draft: { label: 'Draft', className: 'bg-[#EFF5FF] text-[#476285]' },
  archived: { label: 'Archived', className: 'bg-[#EFF5FF] text-[#476285]' },
  closed: { label: 'Closed', className: 'bg-[#EFF5FF] text-[#476285]' },
  completed: { label: 'Completed', className: 'bg-[#DBEAFE] text-[#1D4ED8]' },
  inactive: { label: 'Inactive', className: 'bg-[#EFF5FF] text-[#476285]' },
  graduated: { label: 'Graduated', className: 'bg-[#DCFCE7] text-[#15803D]' },
};

export function StatusBadge({ status, labelOverride }: { status: StatusTone | string; labelOverride?: string }) {
  const meta = STATUS_MAP[status] || {
    label: status,
    className: 'bg-[#EFF5FF] text-[#476285]',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${meta.className}`}>
      {labelOverride || meta.label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#08142B]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white border border-[#DCE7F7] rounded-xl shadow-xl overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5EEFA] bg-[#FFFFFF]">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#0F274A] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[#476285]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#476285] hover:text-[#0F274A] hover:bg-[#EFF6FF] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#08142B]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl h-full flex flex-col bg-white border-l border-[#DCE7F7] shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5EEFA] bg-[#FFFFFF]">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#0F274A] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[#476285] truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="p-1.5 rounded-lg text-[#476285] hover:text-[#0F274A] hover:bg-[#EFF6FF] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-[#C7D7EE] rounded-xl bg-white">
      <div className="w-11 h-11 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8] mb-3.5">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#0F274A]">{title}</h3>
      <p className="mt-1 text-sm text-[#476285] max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-[#0F274A] text-white border border-white/15 shadow-lg text-sm"
          role="status"
        >
          {t.variant === 'success' && <CheckCircle2 className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" />}
          {t.variant === 'error' && <AlertCircle className="w-4 h-4 text-[#FCA5A5] mt-0.5 shrink-0" />}
          {t.variant === 'info' && <Info className="w-4 h-4 text-[#93C5FD] mt-0.5 shrink-0" />}
          <span className="flex-1 leading-snug">{t.title}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss message"
            className="text-white/60 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function PushNotificationStack({
  alerts,
  onOpen,
  onDismiss,
}: {
  alerts: NotificationItem[];
  onOpen: (n: NotificationItem) => void;
  onDismiss: (id: string) => void;
}) {
  if (alerts.length === 0) return null;
  return (
    <div
      className="fixed top-16 sm:top-20 right-4 z-[75] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      {alerts.map((n) => (
        <div
          key={n.id}
          className="bg-white border border-[#BFDBFE] rounded-xl shadow-[0_14px_34px_rgba(15,39,74,0.14)] overflow-hidden"
        >
          <div className="flex items-start gap-3 p-3.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <button
              type="button"
              onClick={() => onOpen(n)}
              className="flex-1 min-w-0 text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#1D4ED8] font-semibold">
                  New Alert
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#1D4ED8] group-hover:underline">
                  Open <ArrowRight className="w-3 h-3" />
                </span>
              </div>
              <div className="mt-0.5 text-xs font-bold text-[#0F274A] truncate">
                {n.title}
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#476285] line-clamp-2 leading-snug">
                {n.message}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onDismiss(n.id)}
              aria-label="Dismiss notification alert"
              className="p-1 rounded-md text-[#6B82A3] hover:text-[#0F274A] hover:bg-[#EFF6FF] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export const inputClass =
  'w-full px-3 py-2 text-sm bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg placeholder:text-[#7D95B5] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-colors';

export const labelClass = 'block text-xs font-semibold text-[#1E3A6B] mb-1.5';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F274A] hover:bg-[#183B70] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

export const btnEmeraldClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-xs';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Yes, Delete',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const iconBg =
    tone === 'danger'
      ? 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]'
      : tone === 'warning'
      ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
      : 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]';

  const confirmBtn =
    tone === 'danger'
      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
      : tone === 'warning'
      ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
      : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white';

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#08142B]/55 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-md bg-white border border-[#DCE7F7] rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-6 flex items-start gap-4">
          <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${iconBg}`}>
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 id="confirm-dialog-title" className="font-display text-base font-bold text-[#0F274A]">
              {title}
            </h3>
            <p id="confirm-dialog-desc" className="mt-1.5 text-sm text-[#476285] leading-relaxed">
              {message}
            </p>
          </div>
        </div>
        <div className="px-6 py-4 bg-[#FFFFFF] border-t border-[#E5EEFA] flex items-center justify-end gap-2.5">
          <button type="button" onClick={onCancel} className={btnSecondaryClass}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer shadow-xs ${confirmBtn}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold text-[#0F274A] bg-white hover:bg-[#EFF6FF] border border-[#C7D7EE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export function PillSelect({
  id,
  value,
  onChange,
  icon: Icon,
  ariaLabel,
  className = '',
  selectClassName = '',
  size = 'md',
  children,
}: {
  id?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  icon: React.ComponentType<{ className?: string }>;
  ariaLabel?: string;
  className?: string;
  selectClassName?: string;
  size?: 'sm' | 'md';
  children: React.ReactNode;
}) {
  const heightCls = size === 'sm' ? 'min-h-[36px] py-1.5 text-xs' : 'min-h-[40px] py-2 text-[13px]';
  return (
    <div
      className={`group relative inline-flex items-center rounded-full bg-[#FFFFFF] border-[1.5px] border-[#3B70F6]/85 hover:border-[#1D4ED8] focus-within:border-[#1D4ED8] focus-within:ring-2 focus-within:ring-[#2563EB]/20 transition-all shadow-[0_1px_2px_rgba(15,39,74,0.04)] shrink-0 ${className}`}
    >
      <Icon
        className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1D4ED8] shrink-0 ${
          size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
        }`}
      />
      <select
        id={id}
        value={value}
        onChange={onChange}
        aria-label={ariaLabel}
        className={`appearance-none w-full bg-transparent pl-9.5 pr-9 ${heightCls} font-medium text-[#0F274A] rounded-full focus:outline-none cursor-pointer truncate ${selectClassName}`}
      >
        {children}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#0F274A] shrink-0 transition-transform group-focus-within:text-[#1D4ED8] ${
          size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
        }`}
      />
    </div>
  );
}

export function SectionTabBar({
  children,
  className = '',
  ariaLabel = 'Section filter tabs',
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex items-center gap-2 overflow-x-auto pb-2.5 pt-0.5 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTabButton({
  active,
  onClick,
  icon: Icon,
  label,
  count,
  className = '',
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count?: number;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`relative inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[38px] rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
        active
          ? 'bg-gradient-to-r from-[#0B5BFF] to-[#1D5BF5] text-white border-[#0B5BFF] shadow-[0_6px_14px_-4px_rgba(11,91,255,0.45)] after:content-[\'\'] after:absolute after:left-2 after:right-2 after:-bottom-[7px] after:h-[2.5px] after:rounded-full after:bg-[#0B5BFF]'
          : 'bg-[#FFFFFF] text-[#0F274A] border-[#DCE7F7] hover:border-[#93C5FD] hover:bg-[#F8FBFF]'
      } ${className}`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#1D4ED8]'}`} />
      <span>
        {label}
        {typeof count === 'number' ? ` (${count})` : ''}
      </span>
    </button>
  );
}

