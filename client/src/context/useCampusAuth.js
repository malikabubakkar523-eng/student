import { useCallback, useEffect, useState } from "react";
import { getAuthToken, setAuthToken } from "../services/api";
import { campusApi } from "../services/campusApi";
import { logSecurityEvent, redactEmail, sharedLoginThrottle, validatePasswordStrength } from "../utils/security";
import { makeId } from "./useOverlayState";
const SESSION_CACHE_KEY = "smit_edu_session_cache_v1";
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
function useCampusAuth(params) {
  const {
    setMode,
    setAccount,
    setPreviewRole,
    setPreviewStudentId,
    setPreviewStore,
    setDbConnected,
    pushToast,
    loadBootstrap,
    resetLiveStore,
    mode,
    account,
    students,
    staffAdmins,
    activeClassName
  } = params;
  const [authReady, setAuthReady] = useState(false);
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
    campusApi.getMe().then(async ({ account: me }) => {
      if (!active) return;
      writeCachedAccount(me);
      setAccount(me);
      setMode("live");
      setDbConnected(true);
      await loadBootstrap();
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
  }, [loadBootstrap, setAccount, setDbConnected, setMode]);
  const loginWithEmailPassword = useCallback(
    async (email, password) => {
      const cleanEmail = email.trim().toLowerCase();
      const throttle = sharedLoginThrottle.check("student", cleanEmail);
      if (!throttle.allowed) {
        return { ok: false, error: `Too many failed attempts. Wait ${throttle.retryAfterSec}s.` };
      }
      try {
        const { account: me } = await campusApi.login(cleanEmail, password);
        sharedLoginThrottle.recordSuccess("student", cleanEmail);
        writeCachedAccount(me);
        setAccount(me);
        setMode("live");
        setDbConnected(true);
        await loadBootstrap();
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
  const loginAdminWithEmailPassword = useCallback(
    async (email, password) => {
      const cleanEmail = email.trim().toLowerCase();
      const throttle = sharedLoginThrottle.check("admin", cleanEmail);
      if (!throttle.allowed) {
        return { ok: false, error: `Too many failed attempts. Wait ${throttle.retryAfterSec}s.` };
      }
      try {
        const { account: me } = await campusApi.adminLogin(cleanEmail, password);
        sharedLoginThrottle.recordSuccess("admin", cleanEmail);
        writeCachedAccount(me);
        setAccount(me);
        setMode("live");
        setDbConnected(true);
        await loadBootstrap();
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
  const loginWithGoogle = useCallback(async () => {
    return {
      ok: false,
      error: "Google OAuth is disabled in MERN mode. Sign in with your registered email and password."
    };
  }, []);
  const loginAdminWithGoogle = useCallback(async () => {
    return {
      ok: false,
      error: "Google OAuth is disabled in MERN mode. Sign in with your admin email and password."
    };
  }, []);
  const resendAdminVerificationEmail = useCallback(async () => {
    return { ok: true, alreadyVerified: true };
  }, []);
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
      return { ok: false, error: strength.error || "Password is too weak." };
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
        return { ok: false, error: strength.error || "Password is too weak." };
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
        return { ok: false, error: strength.error || "Password is too weak." };
      }
      if (mode !== "live") {
        pushToast("Preview mode: password updated locally.", "info");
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
  const provisionStudentAccount = useCallback(
    async (payload) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      const strength = validatePasswordStrength(payload.password);
      if (!strength.valid) {
        return { ok: false, error: strength.error || "Password is too weak." };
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
          return { ok: false, error: strength.error || "Password is too weak." };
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
  const logout = useCallback(async () => {
    setAuthToken(null);
    writeCachedAccount(null);
    setAccount(null);
    setMode("signed_out");
    resetLiveStore();
    pushToast("Signed out.", "info");
  }, [pushToast, resetLiveStore, setAccount, setMode]);
  return {
    authReady,
    loginWithGoogle,
    loginWithEmailPassword,
    loginAdminWithEmailPassword,
    loginAdminWithGoogle,
    resendAdminVerificationEmail,
    requestPasswordReset,
    confirmPasswordReset,
    adminResetUserPassword,
    changeStudentPassword,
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
