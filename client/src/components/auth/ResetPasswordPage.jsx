import { useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { BrandMark } from "../ui/Primitives";

export function ResetPasswordPage({ onBackToSignIn }) {
  const { confirmPasswordReset } = useCampus();
  const params = new URLSearchParams(window.location.search);
  const initialEmail = params.get("email") || "";
  const initialCode = params.get("code") || "";

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const hasPrefilledToken = Boolean(initialEmail && initialCode);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !code.trim()) {
      setError("Missing reset email or verification code.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await confirmPasswordReset(email, code, newPassword);
      if (res.ok) {
        setDone(true);
      } else {
        setError(res.error || "Could not update password.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#0F274A]">
      <header className="h-16 px-5 sm:px-8 flex items-center justify-between border-b border-[#DCE7F7]">
        <button
          type="button"
          onClick={onBackToSignIn}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#39557D] hover:text-[#1D4ED8] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </button>
        <BrandMark />
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-[420px] p-6 sm:p-7 rounded-2xl bg-white border border-[#DCE7F7] shadow-[0_12px_32px_-12px_rgba(15,39,74,0.10)]">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#1D4ED8] text-white mb-3">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F274A]">Set New Password</h1>
            <p className="mt-1 text-xs text-[#526F99]">
              {hasPrefilledToken ? `Resetting password for ${email}` : "Enter your reset details and new password."}
            </p>
          </div>

          {done ? (
            <div className="space-y-4 text-center">
              <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#047857] flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Your password has been updated. You can now sign in.</span>
              </div>
              <button
                type="button"
                onClick={onBackToSignIn}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                Continue to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {!hasPrefilledToken && (
                <>
                  <div>
                    <label htmlFor="rp-email" className="block text-xs font-semibold text-[#1E3A6B] mb-1">
                      Email Address
                    </label>
                    <input
                      id="rp-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#C7D7EE]"
                    />
                  </div>
                  <div>
                    <label htmlFor="rp-code" className="block text-xs font-semibold text-[#1E3A6B] mb-1">
                      6-Digit Reset Code
                    </label>
                    <input
                      id="rp-code"
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#C7D7EE]"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="rp-new" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="rp-new"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8+ chars (Aa1...)"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-[#C7D7EE] focus:border-[#2563EB] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B82A3] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="rp-confirm" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  id="rp-confirm"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#C7D7EE] focus:border-[#2563EB] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Updating Password..." : "Save New Password"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
