import { useEffect, useState } from "react";
import {
  AlertCircle,
  Copy,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { btnEmeraldClass, btnSecondaryClass, inputClass } from "../ui/Primitives";

function formatPin16(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1-");
}

function generatePin16() {
  const buf = new Uint32Array(16);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf, (n) => String(n % 10)).join("");
}

export function TwoFactorPromptModal({ open, onClose }) {
  const { setupTwoFactorPin, pushToast } = useCampus();
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleGenerate = () => {
    const code = generatePin16();
    setPin(formatPin16(code));
    setConfirmPin(formatPin16(code));
    setShowPin(true);
    pushToast("Generated a 16-digit passcode. Save a copy before confirming!", "info");
  };

  const handleCopy = async () => {
    const raw = pin.replace(/\D/g, "");
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(formatPin16(raw));
      pushToast("16-digit passcode copied.", "success");
    } catch {
      pushToast("Please note down the passcode manually.", "info");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    const digits = pin.replace(/\D/g, "");
    const confirmDigits = confirmPin.replace(/\D/g, "");
    if (digits.length !== 16) {
      setErrorMsg("Enter an exact 16-digit passcode (numbers 0–9 only).");
      return;
    }
    if (digits !== confirmDigits) {
      setErrorMsg("Both 16-digit passcode fields must match.");
      return;
    }
    setSaving(true);
    try {
      const res = await setupTwoFactorPin({ pin: digits, confirmPin: confirmDigits });
      if (!res.ok) {
        setErrorMsg(res.error || "Could not enable 2-Step Verification.");
      } else {
        setPin("");
        setConfirmPin("");
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tfa-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#08142B]/50 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md bg-white border border-[#DCE7F7] rounded-3xl shadow-[0_24px_64px_rgba(8,20,43,0.28)] overflow-hidden smit-modal-in">
        {/* Top Accent Strip */}
        <div className="bg-gradient-to-r from-[#0052F5] via-[#0066FF] to-[#2563EB] px-6 py-5 text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 id="tfa-modal-title" className="font-display text-lg font-bold leading-snug">
                Secure Your Account (2-Step Verification)
              </h2>
              <p className="text-xs text-white/85 mt-0.5 leading-relaxed">
                Set your 16-digit security passcode for recovery &amp; protection.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 2-Step Verification reminder"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#476285] leading-relaxed">
            This reminder will keep appearing each time you open the portal until you set your <strong>16-digit 2-Step Verification passcode</strong>. If you ever forget your login password, you can sign in using this code.
          </p>

          {errorMsg && (
            <div role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E3A6B]">Create 16-Digit Passcode</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleGenerate}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Auto-generate
              </button>
              {pin && (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#39557D] hover:text-[#0F274A] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="modal-tfa-pin" className="text-[11.5px] font-semibold text-[#1E3A6B]">
                  Passcode
                </label>
                <span className="font-mono text-[11px] text-[#6B82A3] tabular-nums">
                  {pin.replace(/\D/g, "").length}/16
                </span>
              </div>
              <div className="relative">
                <input
                  id="modal-tfa-pin"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(formatPin16(e.target.value))}
                  placeholder="0000-0000-0000-0000"
                  className={`${inputClass} font-mono tracking-[0.12em] pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? "Hide passcode" : "Show passcode"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="modal-tfa-confirm" className="block text-[11.5px] font-semibold text-[#1E3A6B] mb-1">
                Confirm 16-Digit Passcode
              </label>
              <input
                id="modal-tfa-confirm"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                value={confirmPin}
                onChange={(e) => setConfirmPin(formatPin16(e.target.value))}
                placeholder="Re-enter 16 digits"
                className={`${inputClass} font-mono tracking-[0.12em]`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className={btnSecondaryClass}>
              Set Up Later
            </button>
            <button type="submit" disabled={saving} className={btnEmeraldClass}>
              <ShieldCheck className="w-4 h-4" />
              {saving ? "Activating\u2026" : "Enable 2-Step Verification"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
