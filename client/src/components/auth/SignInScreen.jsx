import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { LOGIN_HERO_IMAGE } from "../../data/seedData";
import { validatePasswordStrength } from "../../utils/security";
import { ForgotPasswordPanel } from "./ForgotPasswordPanel";

function formatPin16(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1-");
}

export function SignInScreen({ onBackToWebsite }) {
  const {
    loginWithEmailPassword,
    completeTwoFactorLogin,
    loginWithTwoFactorPin,
    resetPasswordWithTwoFactorPin
  } = useCampus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin16, setPin16] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showChallengePin, setShowChallengePin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState("password"); // "password" | "challenge" | "forgot" | "twofactor" | "twofactor_reset"
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Please enter both your email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithEmailPassword(email, password);
      if (res.requiresTwoFactor && res.challengeToken) {
        setPendingChallenge({
          challengeToken: res.challengeToken,
          email: res.email || email.trim().toLowerCase(),
          displayName: res.displayName || "",
          activeDeviceCount: res.activeDeviceCount || 0
        });
        setPassword("");
        setPin16("");
        setShowChallengePin(false);
        setView("challenge");
      } else if (!res.ok) {
        setErrorMsg(res.error || "Could not sign in.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChallengeSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const digits = pin16.replace(/\D/g, "");
    if (digits.length !== 16) {
      setErrorMsg("Enter your exact 16-digit 2-Step Verification passcode to continue.");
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
          setView("password");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorLogin = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const digits = pin16.replace(/\D/g, "");
    if (!email.trim() || digits.length !== 16) {
      setErrorMsg("Enter your email and exact 16-digit 2-Step Verification passcode.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithTwoFactorPin(email, digits);
      if (!res.ok) setErrorMsg(res.error || "Invalid 16-digit passcode.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorResetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const digits = pin16.replace(/\D/g, "");
    if (!email.trim() || digits.length !== 16) {
      setErrorMsg("Enter your email and exact 16-digit 2-Step Verification passcode.");
      return;
    }
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      setErrorMsg(strength.errors[0] || "Choose a stronger password.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetPasswordWithTwoFactorPin(email, digits, newPassword);
      if (!res.ok) {
        setErrorMsg(res.error || "Could not reset password.");
      } else {
        setSuccessMsg("Password updated! You can now sign in with your new password.");
        setPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        setView("password");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFFFF] text-[#0F274A]">
      {/* Left Campus Photo Panel */}
      <div className="relative lg:w-[50%] min-h-[250px] lg:min-h-screen flex flex-col justify-between overflow-hidden bg-[#0B1B34]">
        <img
          src={LOGIN_HERO_IMAGE}
          alt="SMIT Edu students walking past the modern glass campus building"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01] transition-transform duration-700"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#08152C]/88 via-[#0F274A]/72 to-[#0052D6]/68"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#061024]/90 via-transparent to-[#08152C]/45"
        />

        <div className="relative z-10 p-6 sm:p-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white text-[#0066FF] flex items-center justify-center shrink-0 shadow-md">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3L3 8l9 5 9-5-9-5z" />
                <path d="M6 10.5v5.2c0 .6.4 1.2 1 1.5 3.1 1.7 6.9 1.7 10 0 .6-.3 1-.9 1-1.5v-5.2" />
              </svg>
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">SMIT Edu</span>
          </div>
          <span className="hidden sm:inline text-xs font-medium text-white/85 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/15">
            Campus Student Portal
          </span>
        </div>

        <div className="relative z-10 p-6 sm:p-10 lg:p-14 max-w-xl smit-panel-in">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.1] tracking-tight text-white text-balance">
            SMIT Edu Student Portal &amp;{" "}
            <span className="font-serif-editorial italic font-normal text-[#BFDBFE]">Academic Hub.</span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/88 max-w-md">
            Sign in with your registered email and password—or recover access anytime using your 16-digit 2-Step Verification passcode.
          </p>

          <div className="mt-8 hidden sm:grid grid-cols-3 gap-6 pt-6 border-t border-white/20">
            <div>
              <div className="flex items-center gap-1.5 text-white text-sm font-semibold">
                <ClipboardList className="w-4 h-4 text-[#93C5FD]" />
                Assignments
              </div>
              <p className="mt-1 text-xs text-white/75 leading-snug">Versioned submissions &amp; history</p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-white text-sm font-semibold">
                <CheckSquare className="w-4 h-4 text-[#93C5FD]" />
                Forms &amp; Surveys
              </div>
              <p className="mt-1 text-xs text-white/75 leading-snug">Check-ins &amp; project intake</p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-white text-sm font-semibold">
                <Award className="w-4 h-4 text-[#93C5FD]" />
                Results &amp; Grades
              </div>
              <p className="mt-1 text-xs text-white/75 leading-snug">Marks &amp; instructor feedback</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            {onBackToWebsite && (
              <button
                type="button"
                onClick={onBackToWebsite}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#39557D] hover:text-[#0066FF] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Website</span>
              </button>
            )}
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6B82A3]">
            Student Portal
          </span>
        </div>

        <div className="w-full max-w-[420px] mx-auto my-8 smit-panel-in">
          <div className="mb-6">
            <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F274A]">
              {view === "challenge"
                ? "2-Step Verification"
                : view === "forgot"
                  ? "Reset Password"
                  : view === "twofactor"
                    ? "Sign In with 2-Step Passcode"
                    : view === "twofactor_reset"
                      ? "Reset via 2-Step Passcode"
                      : "Student Sign In"}
            </h2>
            <p className="mt-1.5 text-sm text-[#526F99]">
              {view === "challenge"
                ? "Password verified. Enter your 16-digit 2-Step Verification passcode to open your Student Portal."
                : view === "forgot"
                  ? "Verify your email with a 6-digit code sent via Gmail."
                  : view === "twofactor"
                    ? "Forgot your password? Enter your 16-digit 2-Step Verification passcode."
                    : view === "twofactor_reset"
                      ? "Verify your 16-digit passcode to set a brand-new password."
                      : "Enter your registered SMIT Edu email and password."}
            </p>
          </div>

          {view === "challenge" ? (
            <div className="space-y-4 smit-panel-in">
              <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#0066FF] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-xs text-[#1E3A6B] leading-relaxed">
                  <div className="font-bold text-[#0F274A] truncate">
                    {pendingChallenge?.displayName || pendingChallenge?.email || email}
                  </div>
                  <div className="text-[#476285] truncate">{pendingChallenge?.email || email}</div>
                  {pendingChallenge?.activeDeviceCount > 0 ? (
                    <p className="mt-1 text-[11.5px] text-[#1D4ED8] font-medium">
                      Active on {pendingChallenge.activeDeviceCount} other device{pendingChallenge.activeDeviceCount === 1 ? "" : "s"}. Confirm your 16-digit passcode to authorize this sign-in.
                    </p>
                  ) : (
                    <p className="mt-1 text-[11.5px] text-[#39557D]">
                      2-Step Verification protects your account on every sign-in.
                    </p>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs leading-relaxed text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleChallengeSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="tfa-challenge-pin" className="block text-xs font-semibold text-[#1E3A6B]">
                      16-Digit 2-Step Verification Passcode
                    </label>
                    <span className="font-mono text-[11px] text-[#6B82A3] tabular-nums">
                      {pin16.replace(/\D/g, "").length}/16
                    </span>
                  </div>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-[#0066FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="tfa-challenge-pin"
                      type={showChallengePin ? "text" : "password"}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      value={pin16}
                      onChange={(e) => setPin16(formatPin16(e.target.value))}
                      placeholder="0000-0000-0000-0000"
                      className="w-full pl-10 pr-10 py-2.5 text-sm font-mono tracking-[0.12em] rounded-xl bg-[#F8FBFF] border border-[#BFDBFE] text-[#0F274A] placeholder:text-[#94A3B8] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowChallengePin((v) => !v)}
                      aria-label={showChallengePin ? "Hide 16-digit passcode" : "Show 16-digit passcode"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B82A3] hover:text-[#0F274A] cursor-pointer"
                    >
                      {showChallengePin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0066FF] hover:bg-[#0052D6] rounded-xl transition-all disabled:opacity-60 cursor-pointer shadow-[0_8px_18px_rgba(0,102,255,0.22)]"
                >
                  {submitting ? "Verifying Passcode\u2026" : "Verify & Open Portal"}
                </button>
              </form>

              <div className="pt-2 flex items-center justify-between text-xs border-t border-[#E5EEFA]">
                <button
                  type="button"
                  onClick={() => {
                    setPendingChallenge(null);
                    setPin16("");
                    setErrorMsg(null);
                    setView("password");
                  }}
                  className="font-semibold text-[#39557D] hover:text-[#0066FF] cursor-pointer"
                >
                  ← Cancel &amp; go back
                </button>
                <span className="text-[11px] text-[#6B82A3]">Portal locked until verified</span>
              </div>
            </div>
          ) : view === "forgot" ? (
            <div className="space-y-4">
              <ForgotPasswordPanel initialEmail={email} onBack={() => setView("password")} />
              <div className="pt-2 border-t border-[#E5EEFA] text-center">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView("twofactor_reset");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] hover:underline cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Use my 16-digit 2-Step passcode instead
                </button>
              </div>
            </div>
          ) : view === "twofactor" || view === "twofactor_reset" ? (
            <>
              {errorMsg && (
                <div role="alert" className="mb-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs leading-relaxed text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={view === "twofactor" ? handleTwoFactorLogin : handleTwoFactorResetPassword} className="space-y-4">
                <div>
                  <label htmlFor="tfa-email" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                    Registered Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="tfa-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#C7D7EE] text-[#0F274A] placeholder:text-[#7D95B5] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="tfa-pin" className="block text-xs font-semibold text-[#1E3A6B]">
                      16-Digit 2-Step Passcode
                    </label>
                    <span className="font-mono text-[11px] text-[#6B82A3] tabular-nums">
                      {pin16.replace(/\D/g, "").length}/16
                    </span>
                  </div>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-[#0066FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="tfa-pin"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={pin16}
                      onChange={(e) => setPin16(formatPin16(e.target.value))}
                      placeholder="0000-0000-0000-0000"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tracking-[0.12em] rounded-xl bg-[#F8FBFF] border border-[#BFDBFE] text-[#0F274A] placeholder:text-[#94A3B8] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
                    />
                  </div>
                </div>

                {view === "twofactor_reset" && (
                  <>
                    <div>
                      <label htmlFor="tfa-new-pw" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                        New Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="tfa-new-pw"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="8+ chars (uppercase, lowercase, number)"
                          className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-white border border-[#C7D7EE] text-[#0F274A] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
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
                    <div>
                      <label htmlFor="tfa-confirm-pw" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                        Confirm New Password
                      </label>
                      <input
                        id="tfa-confirm-pw"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#C7D7EE] text-[#0F274A] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0066FF] hover:bg-[#0052D6] rounded-xl transition-all disabled:opacity-60 cursor-pointer shadow-sm"
                >
                  {submitting
                    ? "Verifying\u2026"
                    : view === "twofactor"
                      ? "Verify & Sign In"
                      : "Update Password"}
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView("password");
                  }}
                  className="font-semibold text-[#39557D] hover:text-[#0066FF] cursor-pointer"
                >
                  ← Back to password login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView(view === "twofactor" ? "twofactor_reset" : "twofactor");
                  }}
                  className="font-semibold text-[#0066FF] hover:underline cursor-pointer"
                >
                  {view === "twofactor" ? "Reset password instead" : "Sign in directly"}
                </button>
              </div>
            </>
          ) : (
            <>
              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs leading-relaxed text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs leading-relaxed text-[#166534]"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-[#FFFFFF] border border-[#C7D7EE] text-[#0F274A] placeholder:text-[#7D95B5] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="block text-xs font-semibold text-[#1E3A6B]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setView("forgot");
                      }}
                      className="text-[11.5px] font-semibold text-[#0066FF] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-[#FFFFFF] border border-[#C7D7EE] text-[#0F274A] placeholder:text-[#7D95B5] focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15 outline-none transition-all"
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
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0066FF] hover:bg-[#0052D6] rounded-xl transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 cursor-pointer shadow-[0_8px_18px_rgba(0,102,255,0.22)]"
                >
                  {submitting ? "Signing in\u2026" : "Sign In"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView("twofactor");
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#0052D6] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-xl transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Forgot password? Use 16-digit 2-Step Passcode
                </button>
              </form>
            </>
          )}

          <p className="mt-5 text-[11.5px] text-[#526F99] leading-relaxed bg-[#F8FBFF] border border-[#DCE7F7] rounded-xl p-3">
            Student accounts are protected with password history rules, multi-device session controls, and 16-digit 2-Step Verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B82A3]">
          <span>© 2026 SMIT Edu · All Cohorts</span>
          <span>Secure academic platform</span>
        </div>
      </div>
    </div>
  );
}
