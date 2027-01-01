import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckSquare,
  ClipboardList,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { ForgotPasswordPanel } from "./ForgotPasswordPanel";

export function SignInScreen({ onBackToWebsite, onOpenAdminLogin }) {
  const { loginWithEmailPassword } = useCampus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Please enter both your email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithEmailPassword(email, password);
      if (!res.ok) setErrorMsg(res.error || "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFFFF] text-[#0F274A]">
      <div className="relative lg:w-[50%] min-h-[240px] lg:min-h-screen flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B1B34] via-[#0F274A] to-[#1D4ED8]">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_20%_20%,rgba(147,197,253,0.45),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,0.35),transparent_50%)]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/70 via-transparent to-[#0B1220]/20" />

        <div className="relative z-10 p-6 sm:p-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-sm">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3L3 8l9 5 9-5-9-5z" />
                <path d="M6 10.5v5.2c0 .6.4 1.2 1 1.5 3.1 1.7 6.9 1.7 10 0 .6-.3 1-.9 1-1.5v-5.2" />
              </svg>
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">SMIT Edu</span>
          </div>
          <span className="hidden sm:inline text-xs font-medium text-white/85">SMIT Edu · Campus Portal</span>
        </div>

        <div className="relative z-10 p-6 sm:p-10 lg:p-14 max-w-xl">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-bold leading-[1.12] tracking-tight text-white text-balance">
            SMIT Edu Student Portal &amp;{" "}
            <span className="font-serif-editorial italic font-normal text-[#BFDBFE]">Academic Hub.</span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/88 max-w-md">
            Sign in with the email and password issued by your class admin to access assignments, forms, and results.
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

      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            {onBackToWebsite && (
              <button
                type="button"
                onClick={onBackToWebsite}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#39557D] hover:text-[#1D4ED8] transition-colors cursor-pointer"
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

        <div className="w-full max-w-[400px] mx-auto my-8">
          <div className="mb-7">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F274A]">
              {forgotMode ? "Reset Password" : "Student Sign In"}
            </h2>
            <p className="mt-1.5 text-sm text-[#526F99]">
              {forgotMode
                ? "Verify your email with a 6-digit code sent via Gmail."
                : "Enter your registered SMIT Edu email and password."}
            </p>
          </div>

          {forgotMode ? (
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
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg bg-[#FFFFFF] border border-[#C7D7EE] text-[#0F274A] placeholder:text-[#7D95B5] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors"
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
                      onClick={() => setForgotMode(true)}
                      className="text-[11.5px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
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
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60 cursor-pointer shadow-sm"
                >
                  {submitting ? "Signing in\u2026" : "Sign In"}
                </button>
              </form>
            </>
          )}

          <p className="mt-5 text-[11.5px] text-[#526F99] leading-relaxed bg-[#FFFFFF] border border-[#DCE7F7] rounded-lg p-3">
            Student accounts are managed by your class administrator. Forgot your password or need access? Ask your class instructor or campus admin to register or reset your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B82A3]">
          <span>© 2026 SMIT Edu · All Cohorts</span>
          {onOpenAdminLogin ? (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="hover:text-[#1D4ED8] transition-colors cursor-pointer"
            >
              Admin Sign-In (/admin)
            </button>
          ) : (
            <span>Secure academic platform</span>
          )}
        </div>
      </div>
    </div>
  );
}
