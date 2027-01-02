import { useCallback, useEffect, useState } from "react";
import { getAuthToken, setAuthToken } from "../services/api";
import { campusApi } from "../services/campusApi";
import { logSecurityEvent, redactEmail, sharedLoginThrottle, validatePasswordStrength } from "../utils/security";
import { makeId } from "./useOverlayState";

const SESSION_CACHE_KEY = "smit_edu_session_cache_v1";
const PREVIEW_2FA_KEY = "smit_edu_preview_2fa_v1";
const PREVIEW_PW_HIST_KEY = "smit_edu_preview_pw_hist_v1";

function formatTwoFactorError(err, fallback) {
  if (err?.status === 404 || /Route not found: .*\/auth\/(2fa|sessions)/i.test(String(err?.message || ""))) {
    return "Your backend server needs to be updated. Push the latest code to GitHub and redeploy the server project (smit-edu-server) on Vercel, then try again.";
  }
  return err instanceof Error ? err.message : fallback;
}

function readCachedAccount() {
  try {
    const raw = localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && parsed.uid ? parsed : null;
  } catch {
    return null;
  }
}
function writeCachedAccount(acct) {
  try {
    if (acct) {
      localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(acct));
    } else {
      localStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
  }
}
function readPreviewTwoFactor() {
  try {
    const raw = localStorage.getItem(PREVIEW_2FA_KEY);
    if (!raw) return { enabled: false, pin: "", updatedAt: "" };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      pin: String(parsed?.pin || ""),
      updatedAt: String(parsed?.updatedAt || "")
    };
  } catch {
    return { enabled: false, pin: "", updatedAt: "" };
  }
}
function writePreviewTwoFactor(state) {
  try {
    localStorage.setItem(PREVIEW_2FA_KEY, JSON.stringify(state));
  } catch {
  }
}
function readPreviewPwHistory() {
  try {
    const raw = localStorage.getItem(PREVIEW_PW_HIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writePreviewPwHistory(list) {
  try {
    localStorage.setItem(PREVIEW_PW_HIST_KEY, JSON.stringify(list.slice(0, 10)));
  } catch {
  }
}

function getPreviewSessions() {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();
  return [
    {
      sid: "preview_current",
      deviceLabel: "Chrome on Desktop (This device)",
      browser: "Chrome",
      os: "Desktop",
      deviceType: "desktop",
      ip: "127.0.0.1",
      createdAt: now,
      lastActiveAt: now,
      isCurrent: true
    },
    {
      sid: "preview_mobile_1",
      deviceLabel: "Safari on iOS (iPhone)",
      browser: "Safari",
      os: "iOS (iPhone)",
      deviceType: "mobile",
      ip: "192.168.1.42",
      createdAt: earlier,
      lastActiveAt: earlier,
      isCurrent: false
    }
  ];
}

function useCampusAuth(params) {
  const {
    setMode,
    setAccount,
    setPreviewRole,
    setPreviewStudentId,
    setPreviewStore,
    setDbConnected,
    pushToast,
    requestConfirm,
    hydrateBootstrap,
    loadBootstrap,
    resetLiveStore,
    mode,
    account,
    students,
    staffAdmins,
    activeClassName
  } = params;
  const [authReady, setAuthReady] = useState(false);
  const [previewTwoFactor, setPreviewTwoFactor] = useState(readPreviewTwoFactor);
  const [previewSessions, setPreviewSessions] = useState(getPreviewSessions);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      writeCachedAccount(null);
      setAuthReady(true);
      return;
    }
    const cached = readCachedAccount();
    if (cached) {
      setAccount(cached);
      setMode("live");
    }
    Promise.all([
      campusApi.getMe(),
      campusApi.getBootstrap().catch((bootErr) => {
        if (bootErr?.status === 401) throw bootErr;
        return null;
      })
    ]).then(([meRes, bootData]) => {
      if (!active) return;
      const me = meRes.account;
      writeCachedAccount(me);
      setAccount(me);
      setMode("live");
      setDbConnected(true);
      if (bootData && hydrateBootstrap) {
        hydrateBootstrap(bootData, { silent: false });
      } else {
        void loadBootstrap();
      }
    }).catch((err) => {
      if (!active) return;
      if (err?.status === 401) {
        setAuthToken(null);
        writeCachedAccount(null);
        setAccount(null);
        setMode("signed_out");
      } else {
        setDbConnected(false);
        if (cached) {
          setAccount(cached);
          setMode("live");
        }
      }
    }).finally(() => {
      if (active) setAuthReady(true);
    });
    return () => {
      active = false;
    };
  }, [hydrateBootstrap, loadBootstrap, setAccount, setDbConnected, setMode]);

  const loginWithEmailPassword = useCallback(
    async (email, password) => {
      const cleanEmail = email.trim().toLowerCase();
      const throttle = sharedLoginThrottle.check("student", cleanEmail);
      if (!throttle.allowed) {
        return { ok: false, error: `Too many failed attempts. Wait ${throttle.retryAfterSec}s.` };
      }
      try {
        const res = await campusApi.login(cleanEmail, password);
        sharedLoginThrottle.recordSuccess("student", cleanEmail);
        if (res?.requiresTwoFactor && res?.challengeToken) {
          logSecurityEvent("login_2fa_challenge", { email: redactEmail(cleanEmail) });
          return {
            ok: false,
            requiresTwoFactor: true,
            challengeToken: res.challengeToken,
            email: res.email || cleanEmail,
            displayName: res.displayName || "",
            activeDeviceCount: res.activeDeviceCount || 0
          };
        }
        const me = res.account;
        writeCachedAccount(me);
        setAccount(me);
        setMode("live");
        setDbConnected(true);
        void loadBootstrap();
        logSecurityEvent("login_success", { email: redactEmail(cleanEmail), role: me.role });
        pushToast(`Welcome back, ${me.displayName}!`, "success");
        return { ok: true };
      } catch (err) {
        sharedLoginThrottle.recordFailure("student", cleanEmail);
        logSecurityEvent("login_failure", { email: redactEmail(cleanEmail) });
        return { ok: false, error: err instanceof Error ? err.message : "Sign-in failed." };
      }
    },
    [loadBootstrap, pushToast, setAccount, setDbConnected, setMode]
  );

  const completeTwoFactorLogin = useCallback(
    async (challengeToken, pin, emailForThrottle = "") => {
      const digits = String(pin || "").replace(/[\s-]/g, "");
      if (!challengeToken) {
        return {
          ok: false,
          expired: true,
          error: "Verification session expired. Enter your email and password again."
        };
      }
      if (!/^\d{16}$/.test(digits)) {
        return { ok: false, error: "Enter your exact 16-digit 2-Step Verification passcode." };
      }
      const key = String(emailForThrottle || "session").trim().toLowerCase();
      const throttle = sharedLoginThrottle.check("2fa_challenge", key);
      if (!throttle.allowed) {
        return { ok: false, error: `Too many wrong passcodes. Wait ${throttle.retryAfterSec}s.` };
      }
      try {
        const res = await campusApi.verifyTwoFactorLogin(challengeToken, digits);
        const me = res.account;
        sharedLoginThrottle.recordSuccess("2fa_challenge", key);
        writeCachedAccount(me);
        setAccount(me);
        setMode("live");
        setDbConnected(true);
        void loadBootstrap();
        logSecurityEvent("login_2fa_verified", { email: redactEmail(me?.email || key), role: me?.role });
        pushToast(`2-Step Verification complete. Welcome, ${me.displayName}!`, "success");
        return { ok: true };
      } catch (err) {
        sharedLoginThrottle.recordFailure("2fa_challenge", key);
        const msg = formatTwoFactorError(err, "Incorrect 16-digit 2-Step Verification passcode.");
        const expired = Boolean(err?.status === 401 && /expired|missing/i.test(String(err?.message || "")));
        return { ok: false, expired, error: msg };
      }
    },
    [loadBootstrap, pushToast, setAccount, setDbConnected, setMode]
  );

  const loginWithTwoFactorPin = useCallback(
    async (email, pin) => {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const digits = String(pin || "").replace(/[\s-]/g, "");
      if (!cleanEmail || !/^\d{16}$/.test(digits)) {
        return { ok: false, error: "Enter your registered email and exact 16-digit 2-Step passcode." };
      }
      const throttle = sharedLoginThrottle.check("2fa_login", cleanEmail);
      if (!throttle.allowed) {
        return { ok: false, error: `Too many failed attempts. Wait ${throttle.retryAfterSec}s.` };
      }
      try {
        const { account: me } = await campusApi.loginWithTwoFactorPin(cleanEmail, digits);
        sharedLoginThrottle.recordSuccess("2fa_login", cleanEmail);
        writeCachedAccount(me);
        setAccount(me);
        setMode("live");
        setDbConnected(true);
        void loadBootstrap();
        pushToast(`Signed in via 2-Step Verification!`, "success");
        return { ok: true };
      } catch (err) {
        sharedLoginThrottle.recordFailure("2fa_login", cleanEmail);
        return { ok: false, error: formatTwoFactorError(err, "Invalid 2-Step passcode.") };
      }
    },
    [loadBootstrap, pushToast, setAccount, setDbConnected, setMode]
  );

  const resetPasswordWithTwoFactorPin = useCallback(
    async (email, pin, newPassword) => {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const digits = String(pin || "").replace(/[\s-]/g, "");
      if (!cleanEmail || !/^\d{16}$/.test(digits)) {
        return { ok: false, error: "Enter your registered email and exact 16-digit 2-Step passcode." };
      }
      const strength = validatePasswordStrength(newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.errors[0] || "Password is too weak." };
      }
      try {
        await campusApi.resetPasswordWithTwoFactorPin(cleanEmail, digits, newPassword);
        pushToast("Password updated using 2-Step Verification. Sign in now.", "success");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatTwoFactorError(err, "Could not reset password.") };
      }
    },
    [pushToast]
  );

  const loginAdminWithEmailPassword = useCallback(
    async (email, password) => {
      const cleanEmail = email.trim().toLowerCase();
      const throttle = sharedLoginThrottle.check("admin", cleanEmail);
      if (!throttle.allowed) {
        return { ok: false, error: `Too many failed attempts. Wait ${throttle.retryAfterSec}s.` };
      }
      try {
        const res = await campusApi.adminLogin(cleanEmail, password);
        sharedLoginThrottle.recordSuccess("admin", cleanEmail);
        if (res?.requiresTwoFactor && res?.challengeToken) {
          logSecurityEvent("admin_login_2fa_challenge", { email: redactEmail(cleanEmail) });
          return {
            ok: false,
            requiresTwoFactor: true,
            challengeToken: res.challengeToken,
            email: res.email || cleanEmail,
            displayName: res.displayName || "",
            activeDeviceCount: res.activeDeviceCount || 0
          };
        }
        const me = res.account;
        writeCachedAccount(me);
        setAccount(me);
        setMode("live");
        setDbConnected(true);
        void loadBootstrap();
        logSecurityEvent("admin_login_success", { email: redactEmail(cleanEmail) });
        pushToast(`Signed in as ${me.displayName}`, "success");
        return { ok: true };
      } catch (err) {
        sharedLoginThrottle.recordFailure("admin", cleanEmail);
        logSecurityEvent("admin_login_failure", { email: redactEmail(cleanEmail) });
        return { ok: false, error: err instanceof Error ? err.message : "Admin sign-in failed." };
      }
    },
    [loadBootstrap, pushToast, setAccount, setDbConnected, setMode]
  );

  const loginWithGoogle = useCallback(async () => ({
    ok: false,
    error: "Google OAuth is disabled in MERN mode. Sign in with your registered email and password."
  }), []);
  const loginAdminWithGoogle = useCallback(async () => ({
    ok: false,
    error: "Google OAuth is disabled in MERN mode. Sign in with your admin email and password."
  }), []);
  const resendAdminVerificationEmail = useCallback(async () => ({ ok: true, alreadyVerified: true }), []);

  const requestPasswordReset = useCallback(async (email) => {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return { ok: false, error: "Enter your email address." };
    try {
      await campusApi.forgotPassword(cleanEmail);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Could not send reset code." };
    }
  }, []);

  const confirmPasswordReset = useCallback(async (email, code, newPassword) => {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      return { ok: false, error: strength.errors[0] || "Password is too weak." };
    }
    try {
      await campusApi.confirmPasswordReset(cleanEmail, code, newPassword);
      pushToast("Password reset successfully. You can sign in now.", "success");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Reset failed." };
    }
  }, [pushToast]);

  const adminResetUserPassword = useCallback(
    async (email, newPassword) => {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const strength = validatePasswordStrength(newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.errors[0] || "Password is too weak." };
      }
      if (mode !== "live") {
        pushToast(`Preview mode: password reset for ${cleanEmail}.`, "info");
        return { ok: true };
      }
      try {
        await campusApi.adminResetPassword(cleanEmail, newPassword);
        pushToast(`Password reset for ${cleanEmail}.`, "success");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Password reset failed." };
      }
    },
    [mode, pushToast]
  );

  const changeStudentPassword = useCallback(
    async (currentPassword, newPassword) => {
      const strength = validatePasswordStrength(newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.errors[0] || "Password is too weak." };
      }
      if (currentPassword === newPassword) {
        return { ok: false, error: "You cannot reuse your current password. Please choose a new password." };
      }
      if (mode !== "live") {
        const hist = readPreviewPwHistory();
        if (hist.includes(newPassword)) {
          return {
            ok: false,
            error: "This password was already used before. Choose a brand-new password."
          };
        }
        writePreviewPwHistory([currentPassword, ...hist]);
        pushToast("Password updated (preview mode).", "success");
        return { ok: true };
      }
      try {
        await campusApi.changePassword(currentPassword, newPassword);
        pushToast("Password updated successfully.", "success");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Password update failed." };
      }
    },
    [mode, pushToast]
  );

  const setupTwoFactorPin = useCallback(
    async ({ pin, confirmPin, currentPassword = "", currentPin = "" }) => {
      const cleanPin = String(pin || "").replace(/[\s-]/g, "");
      const cleanConfirm = String(confirmPin || "").replace(/[\s-]/g, "");
      if (!/^\d{16}$/.test(cleanPin)) {
        return { ok: false, error: "Passcode must be exactly 16 digits (0–9)." };
      }
      if (cleanPin !== cleanConfirm) {
        return { ok: false, error: "Both 16-digit passcodes must match exactly." };
      }
      if (mode !== "live") {
        if (previewTwoFactor.enabled && previewTwoFactor.pin === cleanPin) {
          return { ok: false, error: "Choose a new 16-digit passcode different from your current one." };
        }
        const next = { enabled: true, pin: cleanPin, updatedAt: new Date().toISOString() };
        setPreviewTwoFactor(next);
        writePreviewTwoFactor(next);
        pushToast("2-Step Verification (16-digit passcode) activated!", "success");
        return { ok: true, twoFactorEnabled: true };
      }
      try {
        const res = await campusApi.setupTwoFactorPin({
          pin: cleanPin,
          confirmPin: cleanConfirm,
          currentPassword,
          currentPin
        });
        if (res?.account) {
          writeCachedAccount(res.account);
          setAccount(res.account);
        }
        pushToast("2-Step Verification (16-digit passcode) is now active!", "success");
        return { ok: true, twoFactorEnabled: true };
      } catch (err) {
        return { ok: false, error: formatTwoFactorError(err, "Could not save 2-Step passcode.") };
      }
    },
    [mode, previewTwoFactor, pushToast, setAccount]
  );

  const disableTwoFactorPin = useCallback(
    async ({ currentPassword = "", currentPin = "" }) => {
      if (mode !== "live") {
        const next = { enabled: false, pin: "", updatedAt: new Date().toISOString() };
        setPreviewTwoFactor(next);
        writePreviewTwoFactor(next);
        pushToast("2-Step Verification turned off (preview mode).", "info");
        return { ok: true };
      }
      try {
        const res = await campusApi.disableTwoFactorPin({ currentPassword, currentPin });
        if (res?.account) {
          writeCachedAccount(res.account);
          setAccount(res.account);
        }
        pushToast("2-Step Verification turned off.", "info");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatTwoFactorError(err, "Could not disable 2-Step Verification.") };
      }
    },
    [mode, pushToast, setAccount]
  );

  const fetchActiveSessions = useCallback(async () => {
    if (mode !== "live") {
      return { ok: true, sessions: previewSessions, currentSid: "preview_current" };
    }
    try {
      const data = await campusApi.getSessions();
      return { ok: true, sessions: data.sessions || [], currentSid: data.currentSid || "" };
    } catch (err) {
      return { ok: false, sessions: [], error: formatTwoFactorError(err, "Could not load active devices.") };
    }
  }, [mode, previewSessions]);

  const revokeActiveSession = useCallback(
    async (sid) => {
      if (mode !== "live") {
        if (sid === "preview_current") {
          pushToast("Cannot remove the active preview session here.", "info");
          return { ok: false };
        }
        setPreviewSessions((prev) => prev.filter((s) => s.sid !== sid));
        pushToast("Device signed out successfully.", "success");
        return { ok: true, wasCurrent: false };
      }
      try {
        const res = await campusApi.revokeSession(sid);
        if (res?.wasCurrent) {
          setAuthToken(null);
          writeCachedAccount(null);
          setAccount(null);
          setMode("signed_out");
          resetLiveStore();
        }
        pushToast("Device session removed.", "success");
        return { ok: true, wasCurrent: Boolean(res?.wasCurrent) };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Could not remove device." };
      }
    },
    [mode, pushToast, resetLiveStore, setAccount, setMode]
  );

  const revokeOtherSessions = useCallback(async () => {
    if (mode !== "live") {
      setPreviewSessions((prev) => prev.filter((s) => s.isCurrent));
      pushToast("All other devices signed out.", "success");
      return { ok: true };
    }
    try {
      const res = await campusApi.revokeOtherSessions();
      const count = res?.revokedOthers || 0;
      pushToast(
        count > 0 ? `Signed out from ${count} other device${count === 1 ? "" : "s"}.` : "No other active devices found.",
        "success"
      );
      return { ok: true, revokedOthers: count };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Could not sign out other devices." };
    }
  }, [mode, pushToast]);

  const provisionStudentAccount = useCallback(
    async (payload) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      const strength = validatePasswordStrength(payload.password);
      if (!strength.valid) {
        return { ok: false, error: strength.errors[0] || "Password is too weak." };
      }
      if (students.some((s) => s.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: `A student with email "${cleanEmail}" already exists.` };
      }
      const newStudent = {
        id: makeId("stu"),
        studentId: payload.studentId.trim(),
        fullName: payload.fullName.trim(),
        email: cleanEmail,
        whatsapp: payload.whatsapp.trim(),
        course: "Web & Mobile App Development",
        batchId: "batch_wma_12",
        batchName: payload.batchName || activeClassName || "All Batches",
        batchNumber: "5",
        session: payload.session.trim(),
        avatarUrl: payload.avatarUrl || "",
        status: "active",
        profileCompleted: true,
        enrolledAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (mode === "live") {
        try {
          const { user } = await campusApi.provisionUser({
            email: cleanEmail,
            password: payload.password,
            displayName: newStudent.fullName,
            role: "student",
            studentDocId: newStudent.id
          });
          newStudent.uid = user.uid;
          await campusApi.upsert("students", newStudent);
          await loadBootstrap();
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : "Failed to create student." };
        }
      } else {
        setPreviewStore((prev) => ({ ...prev, students: [newStudent, ...prev.students] }));
      }
      pushToast(`Student ${newStudent.fullName} added.`, "success");
      return { ok: true };
    },
    [activeClassName, loadBootstrap, mode, pushToast, setPreviewStore, students]
  );

  const addStaffAdmin = useCallback(
    async (payload) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      if (staffAdmins.some((s) => s.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: "This email is already in Admin Staff." };
      }
      const staffDoc = {
        id: makeId("staff"),
        fullName: payload.fullName.trim(),
        email: cleanEmail,
        staffRole: payload.staffRole,
        title: payload.title.trim() || "Instructor",
        status: "active",
        isOwner: false,
        addedBy: account?.displayName || "Admin",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (mode === "live") {
        if (!payload.password) {
          return { ok: false, error: "A direct login password (8+ chars) is required." };
        }
        const strength = validatePasswordStrength(payload.password);
        if (!strength.valid) {
          return { ok: false, error: strength.errors[0] || "Password is too weak." };
        }
        try {
          const { user } = await campusApi.provisionUser({
            email: cleanEmail,
            password: payload.password,
            displayName: staffDoc.fullName,
            role: "teacher"
          });
          staffDoc.uid = user.uid;
          await campusApi.upsert("staff-admins", staffDoc);
          await loadBootstrap();
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : "Failed to create staff." };
        }
      } else {
        setPreviewStore((prev) => ({ ...prev, staffAdmins: [staffDoc, ...prev.staffAdmins] }));
      }
      pushToast(`Staff member ${staffDoc.fullName} added.`, "success");
      return {
        ok: true,
        createdNewAuth: true,
        passwordApplied: true,
        staffEmail: cleanEmail,
        staffName: staffDoc.fullName
      };
    },
    [account?.displayName, loadBootstrap, mode, pushToast, setPreviewStore, staffAdmins]
  );

  const enterPreview = useCallback(
    (role) => {
      setPreviewRole(role);
      setMode("preview");
      if (role === "student") {
        const first = students[0];
        if (first) setPreviewStudentId(first.id);
      }
      pushToast(`Entered ${role === "teacher" ? "Admin" : "Student"} preview mode.`, "info");
    },
    [pushToast, setMode, setPreviewRole, setPreviewStudentId, students]
  );

  const switchPreviewStudent = useCallback(
    (studentId) => {
      setPreviewStudentId(studentId);
    },
    [setPreviewStudentId]
  );

  const logout = useCallback(async (opts = {}) => {
    if (!opts?.skipConfirm && requestConfirm) {
      const confirmed = await requestConfirm({
        title: "Sign Out of SMIT Edu?",
        message: "Are you sure you want to sign out on this device? You will need your credentials to sign back in.",
        confirmLabel: "Yes, Sign Out",
        cancelLabel: "Stay Signed In",
        tone: "warning"
      });
      if (!confirmed) return false;
    }
    if (mode === "live") {
      void campusApi.logout().catch(() => {});
    }
    setAuthToken(null);
    writeCachedAccount(null);
    setAccount(null);
    setMode("signed_out");
    resetLiveStore();
    pushToast("Signed out.", "info");
    return true;
  }, [mode, pushToast, requestConfirm, resetLiveStore, setAccount, setMode]);

  return {
    authReady,
    previewTwoFactor,
    loginWithGoogle,
    loginWithEmailPassword,
    completeTwoFactorLogin,
    loginWithTwoFactorPin,
    resetPasswordWithTwoFactorPin,
    loginAdminWithEmailPassword,
    loginAdminWithGoogle,
    resendAdminVerificationEmail,
    requestPasswordReset,
    confirmPasswordReset,
    adminResetUserPassword,
    changeStudentPassword,
    setupTwoFactorPin,
    disableTwoFactorPin,
    fetchActiveSessions,
    revokeActiveSession,
    revokeOtherSessions,
    provisionStudentAccount,
    addStaffAdmin,
    enterPreview,
    switchPreviewStudent,
    logout
  };
}
export {
  useCampusAuth
};
