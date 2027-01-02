import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { BrandMark } from "../ui/Primitives";
import { ForgotPasswordPanel } from "./ForgotPasswordPanel";

function formatPin16(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1-");
}

export function AdminLoginScreen({ onBackToWebsite, accessDeniedMessage }) {
  const { loginAdminWithEmailPassword, completeTwoFactorLogin } = useCampus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin16, setPin16] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [errorMsg, setErrorMsg] = useState(accessDeniedMessage || null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Please enter your admin email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginAdminWithEmailPassword(email, password);
      if (res.requiresTwoFactor && res.challengeToken) {
        setPendingChallenge({
          challengeToken: res.challengeToken,
          email: res.email || email.trim().toLowerCase(),
          displayName: res.displayName || "",
          activeDeviceCount: res.activeDeviceCount || 0
        });
        setPassword("");
        setPin16("");
        setShowPin(false);
      } else if (!res.ok) {
        setErrorMsg(res.error || "Access denied.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChallengeSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    const digits = pin16.replace(/\D/g, "");
    if (digits.length !== 16) {
      setErrorMsg("Enter your exact 16-digit 2-Step Verification passcode.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await completeTwoFactorLogin(
        pendingChallenge?.challengeToken,
        digits,
        pendingChallenge?.email || email
      );
      if (!res.ok) {
        setErrorMsg(res.error || "Incorrect 16-digit 2-Step Verification passcode.");
        if (res.expired) {
          setPendingChallenge(null);
          setPin16("");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#0F274A] selection:bg-[#2563EB]/25">
      <header className="h-16 px-5 sm:px-8 flex items-center justify-between bg-[#FFFFFF] border-b border-[#DCE7F7]">
        <button
          type="button"
          onClick={onBackToWebsite}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#39557D] hover:text-[#1D4ED8] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to SMIT Edu</span>
        </button>

        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#526F99]">
          SMIT Edu · Faculty
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8 bg-[#FFFFFF]">
        <div className="w-full max-w-[440px]">
          <div className="mb-7 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#1D4ED8] text-white shadow-md mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#1D4ED8] font-semibold">
              Restricted Access · /admin
            </div>
            <h1 className="mt-2 font-display text-[28px] font-bold tracking-tight text-[#0F274A]">
              {pendingChallenge ? (
                <>
                  Admin{" "}
                  <span className="font-serif-editorial italic font-normal text-[#1D4ED8]">
                    2-Step Check
                  </span>
                </>
              ) : (
                <>
                  Faculty &amp; Admin{" "}
                  <span className="font-serif-editorial italic font-normal text-[#1D4ED8]">
                    Sign In
                  </span>
                </>
              )}
            </h1>
            <p className="mt-2 text-sm text-[#526F99]">
              {pendingChallenge
                ? "Password verified. Enter your 16-digit security passcode to unlock /admin."
                : "Authorized instructors and administrators only."}
            </p>
          </div>

          <div className="p-6 sm:p-7 rounded-2xl bg-white border border-[#DCE7F7] shadow-[0_12px_32px_-12px_rgba(15,39,74,0.10)]">
            {pendingChallenge ? (
              <div className="space-y-4 smit-panel-in">
                <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3 text-xs text-[#1E3A6B]">
                  <div className="font-bold text-[#0F274A]">
                    {pendingChallenge.displayName || pendingChallenge.email}
                  </div>
                  <div className="text-[#476285]">{pendingChallenge.email}</div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs leading-relaxed text-[#991B1B]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleChallengeSubmit} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="admin-tfa-pin" className="block text-xs font-semibold text-[#1E3A6B]">
                        16-Digit 2-Step Passcode
                      </label>
                      <span className="font-mono text-[11px] text-[#6B82A3] tabular-nums">
                        {pin16.replace(/\D/g, "").length}/16
                      </span>
                    </div>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 text-[#1D4ED8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-tfa-pin"
                        type={showPin ? "text" : "password"}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        autoFocus
                        value={pin16}
                        onChange={(e) => setPin16(formatPin16(e.target.value))}
                        placeholder="0000-0000-0000-0000"
                        className="w-full pl-10 pr-10 py-2.5 text-sm font-mono tracking-[0.12em] rounded-lg bg-[#F8FBFF] border border-[#BFDBFE] text-[#0F274A] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin((v) => !v)}
                        aria-label={showPin ? "Hide passcode" : "Show passcode"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B82A3] hover:text-[#0F274A] cursor-pointer"
                      >
                        {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60 cursor-pointer shadow-sm"
                  >
                    {submitting ? "Verifying\u2026" : "Verify & Open Admin Panel"}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setPendingChallenge(null);
                    setPin16("");
                    setErrorMsg(null);
                  }}
                  className="text-xs font-semibold text-[#39557D] hover:text-[#1D4ED8] cursor-pointer"
                >
                  ← Cancel &amp; use another account
                </button>
              </div>
            ) : forgotMode ? (
              <ForgotPasswordPanel initialEmail={email} onBack={() => setForgotMode(false)} />
            ) : (
              <>
                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs leading-relaxed text-[#991B1B]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="admin-email" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                      Admin Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-email"
                        type="email"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@smit.edu"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg bg-[#FFFFFF] border border-[#C7D7EE] text-[#0F274A] placeholder:text-[#7D95B5] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="admin-password" className="block text-xs font-semibold text-[#1E3A6B]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setForgotMode(true)}
                        className="text-[11.5px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="admin-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter admin password"
                        className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg bg-[#FFFFFF] border border-[#C7D7EE] text-[#0F274A] placeholder:text-[#7D95B5] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B82A3] hover:text-[#0F274A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60 cursor-pointer shadow-sm"
                  >
                    {submitting ? "Verifying Admin Access\u2026" : "Sign In to Admin Panel"}
                  </button>
                </form>
              </>
            )}

            <p className="mt-5 text-[11.5px] leading-relaxed text-[#6B82A3] text-center">
              Credentials are verified server-side via JWT &amp; MongoDB role checks. Student accounts cannot access this panel.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-center">
            <BrandMark />
          </div>
        </div>
      </main>

      <footer className="py-4 px-5 text-center text-[11.5px] text-[#6B82A3] border-t border-[#DCE7F7]">
        © 2026 SMIT Edu · Saylani Mass IT Training · Campus Administration
      </footer>
    </div>
  );
}
