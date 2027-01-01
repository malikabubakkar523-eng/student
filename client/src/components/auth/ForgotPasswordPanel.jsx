import { useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { useCampus } from "../../context/CampusContext";

export function ForgotPasswordPanel({ initialEmail = "", onBack }) {
  const { requestPasswordReset, confirmPasswordReset } = useCampus();
  const [step, setStep] = useState("request");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  const handleSendCode = async (e) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email);
      if (res.ok) {
        setStep("confirm");
        setInfo("If that email is registered, a 6-digit reset code has been sent via Gmail.");
      } else {
        setError(res.error || "Could not send reset code.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const res = await confirmPasswordReset(email, code, newPassword);
      if (res.ok) {
        onBack();
      } else {
        setError(res.error || "Could not reset password.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {info && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E40AF]">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{info}</span>
        </div>
      )}

      {step === "request" ? (
        <form onSubmit={handleSendCode} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
              Registered Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="fp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#C7D7EE] text-[#0F274A] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Sending Code..." : "Send 6-Digit Reset Code"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label htmlFor="fp-code" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
              6-Digit Email Code
            </label>
            <input
              id="fp-code"
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest rounded-lg bg-white border border-[#C7D7EE] text-[#0F274A] focus:border-[#2563EB] outline-none"
            />
          </div>
          <div>
            <label htmlFor="fp-new-pw" className="block text-xs font-semibold text-[#1E3A6B] mb-1.5">
              New Password
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#6B82A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="fp-new-pw"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8+ chars (Aa1...)"
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg bg-white border border-[#C7D7EE] text-[#0F274A] focus:border-[#2563EB] outline-none"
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
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Updating Password..." : "Reset Password"}
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={onBack}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#39557D] hover:text-[#1D4ED8] cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Sign In
      </button>
    </div>
  );
}
