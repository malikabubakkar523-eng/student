import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Tablet,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { formatDateTime } from "../../utils/academicLogic";
import { btnSecondaryClass } from "../ui/Primitives";

function DeviceIcon({ type }) {
  if (type === "mobile") return <Smartphone className="w-5 h-5" />;
  if (type === "tablet") return <Tablet className="w-5 h-5" />;
  return <Laptop className="w-5 h-5" />;
}

export function ActiveDevicesPanel() {
  const { fetchActiveSessions, revokeActiveSession, revokeOtherSessions, requestConfirm } = useCampus();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busySid, setBusySid] = useState(null);
  const [revokingOthers, setRevokingOthers] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchActiveSessions();
      if (res?.ok) {
        setSessions(res.sessions || []);
      }
    } finally {
      setLoading(false);
    }
  }, [fetchActiveSessions]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRemoveDevice = async (session) => {
    const label = session.isCurrent ? "Sign Out This Device?" : "Remove Device Session?";
    const message = session.isCurrent
      ? "You will be signed out of this browser right away."
      : `Remove "${session.deviceLabel}"? That device will be signed out immediately.`;
    const ok = await requestConfirm({
      title: label,
      message,
      confirmLabel: session.isCurrent ? "Sign Out" : "Remove Device",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!ok) return;
    setBusySid(session.sid);
    try {
      const res = await revokeActiveSession(session.sid);
      if (res?.ok && !res.wasCurrent) {
        setSessions((prev) => prev.filter((item) => item.sid !== session.sid));
      }
    } finally {
      setBusySid(null);
    }
  };

  const handleSignOutOthers = async () => {
    const ok = await requestConfirm({
      title: "Sign Out All Other Devices?",
      message: "Every other phone, tablet, or computer logged into this account will be signed out immediately. Only this device will stay signed in.",
      confirmLabel: "Sign Out Others",
      cancelLabel: "Cancel",
      tone: "warning",
    });
    if (!ok) return;
    setRevokingOthers(true);
    try {
      const res = await revokeOtherSessions();
      if (res?.ok) {
        await load();
      }
    } finally {
      setRevokingOthers(false);
    }
  };

  const otherCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs smit-panel-in">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center shrink-0">
            <Laptop className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F274A]">
              Active Logins &amp; Linked Devices
            </h3>
            <p className="text-xs text-[#526F99] mt-0.5 leading-relaxed">
              See every phone, tablet, or computer signed into your account and log out any unrecognized device immediately.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className={`${btnSecondaryClass} px-3 py-1.5 text-xs`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {otherCount > 0 && (
            <button
              type="button"
              onClick={() => void handleSignOutOthers()}
              disabled={revokingOthers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              {revokingOthers ? "Removing\u2026" : "Log Out All Others"}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-18 rounded-xl bg-[#F4F8FF]" />
          <div className="h-18 rounded-xl bg-[#F4F8FF]" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] p-6 text-center text-xs text-[#526F99]">
          <ShieldAlert className="w-6 h-6 text-[#6B82A3] mx-auto mb-2" />
          No active device records found yet. New sign-ins will automatically appear here.
        </div>
      ) : (
        <div className="divide-y divide-[#E5EEFA] border border-[#DCE7F7] rounded-xl overflow-hidden">
          {sessions.map((session) => (
            <div
              key={session.sid}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                session.isCurrent ? "bg-[#F5F9FF]" : "bg-white hover:bg-[#FAFCFF]"
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    session.isCurrent
                      ? "bg-[#0066FF] text-white shadow-xs"
                      : "bg-[#EFF6FF] text-[#1D4ED8]"
                  }`}
                >
                  <DeviceIcon type={session.deviceType} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#0F274A] truncate">
                      {session.deviceLabel}
                    </span>
                    {session.isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D]">
                        <CheckCircle2 className="w-3 h-3" />
                        This device
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-[#526F99]">
                    <span>Signed in: {formatDateTime(session.createdAt)}</span>
                    {session.lastActiveAt && (
                      <span>Last active: {formatDateTime(session.lastActiveAt)}</span>
                    )}
                    {session.ip && <span className="font-mono text-[11px]">IP: {session.ip}</span>}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busySid === session.sid}
                onClick={() => void handleRemoveDevice(session)}
                className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                {busySid === session.sid
                  ? "Removing\u2026"
                  : session.isCurrent
                    ? "Sign Out"
                    : "Remove"}
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="text-[11.5px] text-[#526F99] bg-[#F8FBFF] border border-[#E5EEFA] rounded-xl px-3.5 py-2.5">
        Tip: If you see a phone or browser you do not recognize, click <strong>Remove</strong> and immediately change your password in the Security tab.
      </p>
    </div>
  );
}
