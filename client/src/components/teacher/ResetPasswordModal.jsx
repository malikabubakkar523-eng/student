import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, RefreshCw } from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { generateStrongPassword } from "../../utils/security";
import { Modal, btnEmeraldClass, btnSecondaryClass, inputClass, labelClass } from "../ui/Primitives";

export function ResetPasswordModal({ open, target, onClose }) {
  const { adminResetUserPassword } = useCampus();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setPassword(generateStrongPassword(12));
      setShow(true);
      setError("");
    }
  }, [open, target?.email]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!target?.email) return;
    setError("");
    setSaving(true);
    try {
      const res = await adminResetUserPassword(target.email, password);
      if (res.ok) {
        onClose();
      } else {
        setError(res.error || "Could not reset password.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reset Account Password"
      subtitle={target ? `${target.name} (${target.email})` : ""}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="reset-pw-input" className={labelClass}>
              New Password
            </label>
            <button
              type="button"
              onClick={() => {
                setPassword(generateStrongPassword(12));
                setShow(true);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Generate
            </button>
          </div>
          <div className="relative">
            <input
              id="reset-pw-input"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8+ chars (Aa1...)"
              className={`${inputClass} pr-10 font-mono`}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526F99] hover:text-[#0F274A] cursor-pointer"
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-[#526F99]">
            Share this new password directly with the user so they can sign in.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5EEFA]">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={btnEmeraldClass}>
            <KeyRound className="w-4 h-4" />
            {saving ? "Saving..." : "Set New Password"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
