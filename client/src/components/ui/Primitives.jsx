import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Info,
  X,
  ZoomIn
} from "lucide-react";
import {
  computeSwipeDelta,
  computeSwipeOpacity,
  shouldDismissOnSwipe
} from "../../utils/swipeDismiss";
function BrandMark({
  compact = false,
  inverted = false,
  alwaysRenderLabel = false,
  labelRef
}) {
  return <div className="flex items-center min-w-0 overflow-hidden">
      <div
    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-[0_4px_12px_-2px_rgba(0,91,255,0.34)] ${inverted ? "bg-white text-[#005BFF]" : "bg-gradient-to-br from-[#0062FF] to-[#004AE0] text-white"}`}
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
      {(alwaysRenderLabel || !compact) && <span
    ref={labelRef}
    className={`font-display text-[19px] font-bold tracking-tight whitespace-nowrap overflow-hidden ml-2.5 ${inverted ? "text-white" : "text-[#0B2447]"}`}
  >
          SMIT{" "}
          <span className={inverted ? "text-white/90" : "text-[#005BFF]"}>Edu</span>
        </span>}
    </div>;
}
function Avatar({
  src,
  name,
  size = "md",
  shape = "rounded",
  tone = "soft",
  onClick
}) {
  const [errored, setErrored] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "SE";
  const sizeClass = {
    xs: "w-7 h-7 text-[11px]",
    sm: "w-8 h-8 text-xs",
    md: "w-9 h-9 text-xs",
    lg: "w-11 h-11 text-sm",
    xl: "w-16 h-16 text-lg"
  }[size];
  const radiusClass = shape === "circle" ? "rounded-full" : "rounded-lg";
  const toneClass = tone === "solid" ? "bg-gradient-to-br from-[#0062FF] to-[#004AE0] text-white border-[#005BFF] shadow-[0_3px_10px_-2px_rgba(0,91,255,0.4)]" : "bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]";
  if (!src || errored) {
    const inner = <div
      className={`${sizeClass} ${radiusClass} ${toneClass} font-bold flex items-center justify-center shrink-0 select-none border`}
      aria-hidden={!onClick}
    >
        {initials}
      </div>;
    if (!onClick) return inner;
    return <button
      type="button"
      onClick={onClick}
      aria-label={`View photo of ${name}`}
      className={`shrink-0 ${radiusClass} focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer`}
    >
        {inner}
      </button>;
  }
  if (!onClick) {
    return <img
      src={src}
      alt={name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${sizeClass} ${radiusClass} object-cover bg-[#EFF6FF] border border-[#DCE7F7] shrink-0`}
    />;
  }
  return <button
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
    </button>;
}
function ImageLightbox({
  open,
  src,
  title,
  subtitle,
  onClose
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const initials = title.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "SE";
  return <div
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
            {subtitle && <p className="mt-0.5 text-[11px] font-mono text-[#526F99] truncate">{subtitle}</p>}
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
          {src ? <img
    src={src}
    alt={title}
    referrerPolicy="no-referrer"
    className="w-full max-h-[65vh] object-contain rounded-xl border border-[#DCE7F7] bg-white"
  /> : <div className="w-56 h-56 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] font-display text-5xl font-bold flex items-center justify-center">
              {initials}
            </div>}
        </div>
      </div>
    </div>;
}
const STATUS_MAP = {
  submitted: { label: "Submitted", className: "bg-[#DBEAFE] text-[#1D4ED8]" },
  approved: { label: "Approved", className: "bg-[#DCFCE7] text-[#15803D]" },
  reviewed: { label: "Reviewed", className: "bg-[#E0F2FE] text-[#0369A1]" },
  published: { label: "Published", className: "bg-[#DBEAFE] text-[#1D4ED8]" },
  active: { label: "Active", className: "bg-[#DBEAFE] text-[#1D4ED8]" },
  live: { label: "Live Now", className: "bg-[#DCFCE7] text-[#15803D]" },
  pending: { label: "Pending", className: "bg-[#FEF3C7] text-[#B45309]" },
  pending_review: { label: "Pending Review", className: "bg-[#FEF3C7] text-[#B45309]" },
  waiting: { label: "Waiting", className: "bg-[#FEF3C7] text-[#B45309]" },
  scheduled: { label: "Scheduled", className: "bg-[#E0E7FF] text-[#4338CA]" },
  late: { label: "Late", className: "bg-[#FFEDD5] text-[#C2410C]" },
  revision_requested: { label: "Revision Needed", className: "bg-[#FFEDD5] text-[#C2410C]" },
  overdue: { label: "Overdue", className: "bg-[#FEE2E2] text-[#B91C1C]" },
  draft: { label: "Draft", className: "bg-[#EFF5FF] text-[#476285]" },
  archived: { label: "Archived", className: "bg-[#EFF5FF] text-[#476285]" },
  closed: { label: "Closed", className: "bg-[#EFF5FF] text-[#476285]" },
  completed: { label: "Completed", className: "bg-[#DBEAFE] text-[#1D4ED8]" },
  inactive: { label: "Inactive", className: "bg-[#EFF5FF] text-[#476285]" },
  graduated: { label: "Graduated", className: "bg-[#DCFCE7] text-[#15803D]" }
};
function StatusBadge({ status, labelOverride }) {
  const meta = STATUS_MAP[status] || {
    label: status,
    className: "bg-[#EFF5FF] text-[#476285]"
  };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${meta.className}`}>
      {labelOverride || meta.label}
    </span>;
}
function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-2xl"
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div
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
            {subtitle && <p className="mt-0.5 text-sm text-[#476285]">{subtitle}</p>}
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
    </div>;
}
function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  children
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div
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
            {subtitle && <p className="mt-0.5 text-sm text-[#476285] truncate">{subtitle}</p>}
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
    </div>;
}
function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction
}) {
  return <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-[#C7D7EE] rounded-xl bg-white">
      <div className="w-11 h-11 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8] mb-3.5">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#0F274A]">{title}</h3>
      <p className="mt-1 text-sm text-[#476285] max-w-md">{description}</p>
      {actionLabel && onAction && <button
    type="button"
    onClick={onAction}
    className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
  >
          {actionLabel}
        </button>}
    </div>;
}
function SwipeablePopup({ onDismiss, className = "", role, children }) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exitingDir, setExitingDir] = useState(0);
  const gestureRef = useRef({ active: false, startX: 0, startTime: 0, moved: false });
  const dismissTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) window.clearTimeout(dismissTimerRef.current);
    };
  }, []);

  const handlePointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    gestureRef.current = {
      active: true,
      startX: e.clientX,
      startTime: performance.now(),
      moved: false
    };
    setDragging(true);
  };

  const handlePointerMove = (e) => {
    const g = gestureRef.current;
    if (!g.active) return;
    const dx = computeSwipeDelta(g.startX, e.clientX);
    if (Math.abs(dx) > 6) {
      g.moved = true;
      try {
        if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }
      } catch {
      }
    }
    setDragX(dx);
  };

  const finishGesture = (e) => {
    const g = gestureRef.current;
    if (!g.active) return;
    g.active = false;
    setDragging(false);
    const dx = computeSwipeDelta(g.startX, e.clientX);
    const elapsed = Math.max(1, performance.now() - g.startTime);
    const velocity = dx / elapsed;
    if (shouldDismissOnSwipe(dx, velocity)) {
      const dir = dx >= 0 ? 1 : -1;
      setExitingDir(dir);
      setDragX(dir * 340);
      dismissTimerRef.current = window.setTimeout(() => {
        onDismiss();
      }, 150);
    } else {
      setDragX(0);
    }
  };

  const handleClickCapture = (e) => {
    if (gestureRef.current.moved) {
      gestureRef.current.moved = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div
      role={role}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishGesture}
      onPointerCancel={finishGesture}
      onClickCapture={handleClickCapture}
      style={{
        transform: `translate3d(${dragX}px, 0, 0)`,
        opacity: exitingDir !== 0 ? 0 : computeSwipeOpacity(dragX),
        transition: dragging
          ? "none"
          : "transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease"
      }}
      className={`smit-toast-in touch-pan-y select-none cursor-grab active:cursor-grabbing ${className}`}
    >
      {children}
    </div>
  );
}

function ToastContainer({
  toasts,
  onDismiss
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed top-3 sm:top-4 right-3 sm:right-5 z-[85] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-1.5rem)] sm:w-[360px] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const tone =
          t.variant === "success"
            ? { iconWrap: "bg-[#ECFDF5] text-[#059669] border-[#BBF7D0]", bar: "bg-[#10B981]" }
            : t.variant === "error"
              ? { iconWrap: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]", bar: "bg-[#EF4444]" }
              : { iconWrap: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]", bar: "bg-[#1D4ED8]" };
        return (
          <SwipeablePopup
            key={t.id}
            role="status"
            onDismiss={() => onDismiss(t.id)}
            className="pointer-events-auto relative bg-white text-[#0F274A] border border-[#C7D7EE] rounded-2xl shadow-[0_18px_44px_rgba(15,39,74,0.18)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-3.5 py-3">
              <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${tone.iconWrap}`}>
                {t.variant === "success" && <CheckCircle2 className="w-4 h-4" />}
                {t.variant === "error" && <AlertCircle className="w-4 h-4" />}
                {t.variant !== "success" && t.variant !== "error" && <Info className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[#0F274A] leading-snug break-words">
                  {t.title}
                </p>
                <p className="text-[10px] text-[#7D95B5] mt-0.5">Swipe right or click X to dismiss</p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                aria-label="Dismiss message"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6B82A3] hover:text-[#0F274A] hover:bg-[#EFF6FF] shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </SwipeablePopup>
        );
      })}
    </div>
  );
}

function PushNotificationStack({
  alerts,
  onOpen,
  onDismiss,
  offsetForToasts = false
}) {
  if (alerts.length === 0) return null;
  return (
    <div
      className={`fixed right-3 sm:right-5 z-[80] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-1.5rem)] sm:w-[376px] pointer-events-none transition-[top] duration-200 ${
        offsetForToasts ? "top-20 sm:top-24" : "top-3 sm:top-4"
      }`}
      aria-live="polite"
    >
      {alerts.map((n) => (
        <SwipeablePopup
          key={n.id}
          onDismiss={() => onDismiss(n.id)}
          className="pointer-events-auto bg-white border border-[#93C5FD] rounded-2xl shadow-[0_18px_44px_rgba(15,39,74,0.18)] overflow-hidden"
        >
          <div className="flex items-start gap-3 p-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0">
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
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6B82A3] hover:text-[#0F274A] hover:bg-[#EFF6FF] shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </SwipeablePopup>
      ))}
    </div>
  );
}
const inputClass = "w-full px-3 py-2 text-sm bg-white text-[#0F274A] border border-[#C7D7EE] rounded-lg placeholder:text-[#7D95B5] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] transition-colors";
const labelClass = "block text-xs font-semibold text-[#1E3A6B] mb-1.5";
const btnPrimaryClass = "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F274A] hover:bg-[#183B70] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const btnEmeraldClass = "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-xs";
function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Yes, Delete",
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  const iconBg = tone === "danger" ? "bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]" : tone === "warning" ? "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]" : "bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]";
  const confirmBtn = tone === "danger" ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white" : tone === "warning" ? "bg-[#D97706] hover:bg-[#B45309] text-white" : "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white";
  return <div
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
    </div>;
}
const btnSecondaryClass = "inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold text-[#0F274A] bg-white hover:bg-[#EFF6FF] border border-[#C7D7EE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer";
function PillSelect({
  id,
  value,
  onChange,
  icon: Icon,
  ariaLabel,
  className = "",
  selectClassName = "",
  size = "md",
  children
}) {
  const heightCls = size === "sm" ? "min-h-[36px] py-1.5 text-xs" : "min-h-[40px] py-2 text-[13px]";
  return <div
    className={`group relative inline-flex items-center rounded-full bg-[#FFFFFF] border-[1.5px] border-[#3B70F6]/85 hover:border-[#1D4ED8] focus-within:border-[#1D4ED8] focus-within:ring-2 focus-within:ring-[#2563EB]/20 transition-all shadow-[0_1px_2px_rgba(15,39,74,0.04)] shrink-0 ${className}`}
  >
      <Icon
    className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1D4ED8] shrink-0 ${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"}`}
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
    className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#0F274A] shrink-0 transition-transform group-focus-within:text-[#1D4ED8] ${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"}`}
  />
    </div>;
}
function SectionTabBar({
  children,
  className = "",
  ariaLabel = "Section filter tabs"
}) {
  return <div
    role="tablist"
    aria-label={ariaLabel}
    className={`flex items-center gap-2 overflow-x-auto pb-2.5 pt-0.5 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
  >
      {children}
    </div>;
}
function SectionTabButton({
  active,
  onClick,
  icon: Icon,
  label,
  count,
  className = ""
}) {
  return <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={`relative inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[38px] rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${active ? "bg-gradient-to-r from-[#0B5BFF] to-[#1D5BF5] text-white border-[#0B5BFF] shadow-[0_6px_14px_-4px_rgba(11,91,255,0.45)] after:content-[''] after:absolute after:left-2 after:right-2 after:-bottom-[7px] after:h-[2.5px] after:rounded-full after:bg-[#0B5BFF]" : "bg-[#FFFFFF] text-[#0F274A] border-[#DCE7F7] hover:border-[#93C5FD] hover:bg-[#F8FBFF]"} ${className}`}
  >
      <Icon className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-[#1D4ED8]"}`} />
      <span>
        {label}
        {typeof count === "number" ? ` (${count})` : ""}
      </span>
    </button>;
}
export {
  Avatar,
  BrandMark,
  ConfirmDialog,
  EmptyState,
  ImageLightbox,
  Modal,
  PillSelect,
  PushNotificationStack,
  SectionTabBar,
  SectionTabButton,
  SlideDrawer,
  StatusBadge,
  ToastContainer,
  btnEmeraldClass,
  btnPrimaryClass,
  btnSecondaryClass,
  inputClass,
  labelClass
};
