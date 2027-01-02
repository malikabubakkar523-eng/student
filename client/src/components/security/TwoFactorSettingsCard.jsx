import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  ShieldOff,
  Sparkles,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { formatDateTime } from "../../utils/academicLogic";
import { btnEmeraldClass, btnSecondaryClass, inputClass, labelClass } from "../ui/Primitives";

function formatPin16(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1-");
}

function generatePin16() {
  const buf = new Uint32Array(16);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf, (n) => String(n % 10)).join("");
}

export function TwoFactorSettingsCard() {
  const { account, setupTwoFactorPin, disableTwoFactorPin, pushToast } = useCampus();
  const isEnabled = Boolean(account?.twoFactorEnabled);

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [mode, setMode] = useState("idle"); // "idle" | "setup" | "disable"
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleGenerate = () => {
    const code = generatePin16();
    setPin(formatPin16(code));
    setConfirmPin(formatPin16(code));
    setShowPin(true);
    pushToast("Generated a secure 16-digit passcode. Save a copy somewhere safe!", "info");
  };

  const handleCopy = async () => {
    const raw = pin.replace(/\D/g, "");
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(formatPin16(raw));
      pushToast("16-digit passcode copied to clipboard.", "success");
    } catch {
      pushToast("Could not copy automatically. Please write it down safely.", "info");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const digits = pin.replace(/\D/g, "");
    const confirmDigits = confirmPin.replace(/\D/g, "");
    if (digits.length !== 16) {
      setErrorMsg("Your 2-Step Verification passcode must be exactly 16 digits.");
      return;
    }
    if (digits !== confirmDigits) {
      setErrorMsg("Both 16-digit passcode fields must match.");
      return;
    }
    if (isEnabled && !currentPassword) {
      setErrorMsg("Enter your current login password to change your 2-Step passcode.");
      return;
    }
    setSaving(true);
    try {
      const res = await setupTwoFactorPin({
        pin: digits,
        confirmPin: confirmDigits,
        currentPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error || "Could not save passcode.");
      } else {
        setSuccessMsg("2-Step Verification (16-digit passcode) is now active on your account.");
        setPin("");
        setConfirmPin("");
        setCurrentPassword("");
        setMode("idle");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDisable = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!currentPassword) {
      setErrorMsg("Enter your current password to turn off 2-Step Verification.");
      return;
    }
    setSaving(true);
    try {
      const res = await disableTwoFactorPin({ currentPassword });
      if (!res.ok) {
        setErrorMsg(res.error || "Could not disable 2-Step Verification.");
      } else {
        setSuccessMsg("2-Step Verification has been turned off.");
        setCurrentPassword("");
        setMode("idle");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs smit-panel-in">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isEnabled ? "bg-[#F0FDF4] text-[#15803D]" : "bg-[#EFF6FF] text-[#0066FF]"
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F274A]">
              2-Step Verification (16-Digit Passcode)
            </h3>
            <p className="text-xs text-[#526F99] mt-0.5 leading-relaxed">
              Add an extra WhatsApp-style security passcode. If you ever forget your login password, you can sign in or reset access using this 16-digit passcode.
            </p>
          </div>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
            isEnabled
              ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
              : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
          }`}
        >
          {isEnabled ? "Enabled" : "Not Set Up"}
        </span>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div role="status" className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {mode === "idle" ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#F8FBFF] border border-[#E5EEFA] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#476285]">
              {isEnabled ? (
                <>
                  Your account is protected with a hashed <strong>16-digit passcode</strong>.
                  {account?.twoFactorUpdatedAt ? ` Updated ${formatDateTime(account.twoFactorUpdatedAt)}.` : ""}
                </>
              ) : (
                <>
                  Your account does <strong>not</strong> have 2-Step Verification active yet. Set a 16-digit passcode to protect your portal access.
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setMode("setup");
              }}
              className={btnEmeraldClass}
            >
              <KeyRound className="w-4 h-4" />
              {isEnabled ? "Change 16-Digit Passcode" : "Set Up 16-Digit Passcode"}
            </button>
            {isEnabled && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setMode("disable");
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] transition-colors cursor-pointer"
              >
                <ShieldOff className="w-4 h-4" />
                Turn Off 2-Step Verification
              </button>
            )}
          </div>
        </div>
      ) : mode === "setup" ? (
        <form onSubmit={handleSave} className="space-y-4">
          {isEnabled && (
            <div>
              <label htmlFor="tfa-curr-pw" className={labelClass}>Current Login Password</label>
              <input
                id="tfa-curr-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Confirm your current password"
                className={inputClass}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E3A6B]">Enter a 16-digit numeric passcode</span>
            <div className="flex items-center gap-2">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="tfa-pin-new" className="text-xs font-semibold text-[#1E3A6B]">16-Digit Passcode</label>
                <span className="font-mono text-[11px] text-[#6B82A3] tabular-nums">
                  {pin.replace(/\D/g, "").length}/16
                </span>
              </div>
              <div className="relative">
                <input
                  id="tfa-pin-new"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(formatPin16(e.target.value))}
                  placeholder="0000-0000-0000-0000"
                  className={`${inputClass} font-mono tracking-[0.1em] pr-10`}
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
              <label htmlFor="tfa-pin-confirm" className="block text-xs font-semibold text-[#1E3A6B] mb-1">
                Confirm 16-Digit Passcode
              </label>
              <input
                id="tfa-pin-confirm"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                value={confirmPin}
                onChange={(e) => setConfirmPin(formatPin16(e.target.value))}
                placeholder="Re-enter 16 digits"
                className={`${inputClass} font-mono tracking-[0.1em]`}
              />
            </div>
          </div>

          <p className="text-[11.5px] text-[#526F99] bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-3">
            Stored securely using one-way encryption. Write this 16-digit passcode down in a safe place—you can use it to sign in if you ever forget your password.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setMode("idle");
                setErrorMsg(null);
              }}
              className={btnSecondaryClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnEmeraldClass}>
              <ShieldCheck className="w-4 h-4" />
              {saving ? "Saving\u2026" : "Save 2-Step Passcode"}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleDisable} className="space-y-4">
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#991B1B]">
            Turning off 2-Step Verification removes your 16-digit backup sign-in passcode and you will be prompted again on your next visit.
          </div>
          <div>
            <label htmlFor="tfa-disable-pw" className={labelClass}>Current Login Password</label>
            <input
              id="tfa-disable-pw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter your password to confirm"
              className={inputClass}
            />
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button type="button" onClick={() => setMode("idle")} className={btnSecondaryClass}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {saving ? "Disabling\u2026" : "Confirm Turn Off"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
