import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SETTINGS } from "../data/seedData";
import { getAuthToken, testServerConnection } from "../services/api";
import { campusApi } from "../services/campusApi";
import { isNotificationVisibleForAccount } from "../utils/academicLogic";
import {
  ADMIN_AUTOBACKUP_STORAGE_KEY,
  STUDENT_AUTOBACKUP_STORAGE_KEY,
  createAdminBackupPayload,
  createStudentBackupPayload,
  downloadBackupJson,
  loadLocalAutoBackups,
  saveLocalAutoBackup
} from "../utils/backupLogic";
import { useCampusActions } from "./useCampusActions";
import { useCampusAuth } from "./useCampusAuth";
import { useOverlayState } from "./useOverlayState";
import { loadPreviewState, PREVIEW_STORAGE_KEY } from "./usePreviewState";
import { makeId } from "./useOverlayState";
const CampusContext = createContext(null);
const CampusUiOverlayContext = createContext(null);
function CampusProvider({ children }) {
  const overlay = useOverlayState();
  const [mode, setMode] = useState("signed_out");
  const [account, setAccount] = useState(null);
  const [previewRole, setPreviewRole] = useState("student");
  const [previewStudentId, setPreviewStudentId] = useState("stu_1");
  const [previewStore, setPreviewStore] = useState(loadPreviewState);
  const [liveBatches, setLiveBatches] = useState([]);
  const [liveStudents, setLiveStudents] = useState([]);
  const [liveAssignments, setLiveAssignments] = useState([]);
  const [liveSubmissions, setLiveSubmissions] = useState([]);
  const [liveAnnouncements, setLiveAnnouncements] = useState([]);
  const [liveForms, setLiveForms] = useState([]);
  const [liveFormResponses, setLiveFormResponses] = useState([]);
  const [liveSessions, setLiveSessions] = useState([]);
  const [liveNotifications, setLiveNotifications] = useState([]);
  const [liveStaffAdmins, setLiveStaffAdmins] = useState([]);
  const [liveAttendance, setLiveAttendance] = useState([]);
  const [liveSettings, setLiveSettings] = useState(DEFAULT_SETTINGS);
  const [publicStats, setPublicStats] = useState(null);
  const publicSyncVersionRef = useRef(0);
  const [dataLoading, setDataLoading] = useState(false);
  const [dbConnected, setDbConnected] = useState(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [activeClassId, setActiveClassId] = useState("all");
  const [adminAutoBackups, setAdminAutoBackups] = useState(
    () => loadLocalAutoBackups(ADMIN_AUTOBACKUP_STORAGE_KEY)
  );
  const [studentAutoBackups, setStudentAutoBackups] = useState(
    () => loadLocalAutoBackups(STUDENT_AUTOBACKUP_STORAGE_KEY)
  );
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(previewStore));
    } catch {
    }
  }, [previewStore]);
  const loadPublicPortal = useCallback(async () => {
    try {
      const pub = await campusApi.getPublicPortal();
      if (!pub || typeof pub !== "object") return;
      setLiveBatches(Array.isArray(pub.batches) ? pub.batches : []);
      setLiveAnnouncements(Array.isArray(pub.announcements) ? pub.announcements : []);
      setLiveForms(Array.isArray(pub.forms) ? pub.forms : []);
      if (Array.isArray(pub.assignments)) setLiveAssignments(pub.assignments);
      if (pub.settings) setLiveSettings(pub.settings);
      setPublicStats(pub.stats || null);
      if (typeof pub.syncVersion === "number") {
        publicSyncVersionRef.current = pub.syncVersion;
      }
      setDbConnected(true);
    } catch {
      setDbConnected(false);
      setPublicStats(null);
    }
  }, []);
  useEffect(() => {
    if (mode !== "signed_out") return;
    let disposed = false;
    void loadPublicPortal();
    const checkPublicSync = async () => {
      if (disposed || document.hidden || (typeof navigator !== "undefined" && !navigator.onLine)) return;
      try {
        const state = await campusApi.getSyncState();
        if (disposed) return;
        const remoteVersion = typeof state?.version === "number" ? state.version : 0;
        if (remoteVersion !== publicSyncVersionRef.current) {
          await loadPublicPortal();
        }
      } catch {
      }
    };
    let channel = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel("smit_edu_realtime_v1");
        channel.onmessage = () => {
          if (!disposed) void loadPublicPortal();
        };
      } catch {
      }
    }
    const intervalId = window.setInterval(() => {
      if (dbConnected === true) {
        void checkPublicSync();
      }
    }, 6000);
    const onVisibility = () => {
      if (!document.hidden) void checkPublicSync();
    };
    const onFocus = () => {
      void checkPublicSync();
    };
    const onOnline = () => {
      void loadPublicPortal();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      if (channel) channel.close();
    };
  }, [dbConnected, loadPublicPortal, mode]);
  const syncVersionRef = useRef(0);
  const syncInFlightRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const hasLoadedLiveRef = useRef(false);
  const seenNotifIdsRef = useRef(new Set());
  const accountRef = useRef(account);
  const pushNotifAlertRef = useRef(overlay.pushNotificationAlert);
  useEffect(() => {
    accountRef.current = account;
  }, [account]);
  useEffect(() => {
    pushNotifAlertRef.current = overlay.pushNotificationAlert;
  }, [overlay.pushNotificationAlert]);
  const hydrateBootstrap = useCallback((data, opts = {}) => {
    if (!data || typeof data !== "object") return;
    const silent = Boolean(opts?.silent);
    const batches = Array.isArray(data.batches) ? data.batches : [];
    const students = Array.isArray(data.students) ? data.students : [];
    const assignments = Array.isArray(data.assignments) ? data.assignments : [];
    const submissions = Array.isArray(data.submissions) ? data.submissions : [];
    const announcements = Array.isArray(data.announcements) ? data.announcements : [];
    const forms = Array.isArray(data.forms) ? data.forms : [];
    const formResponses = Array.isArray(data.formResponses) ? data.formResponses : [];
    const sessions = Array.isArray(data.sessions) ? data.sessions : [];
    const incomingNotifs = Array.isArray(data.notifications) ? data.notifications : [];
    const staffAdmins = Array.isArray(data.staffAdmins) ? data.staffAdmins : [];
    const attendance = Array.isArray(data.attendance) ? data.attendance : [];

    setLiveBatches(batches);
    setLiveStudents(students);
    setLiveAssignments(assignments);
    setLiveSubmissions(submissions);
    setLiveAnnouncements(announcements);
    setLiveForms(forms);
    setLiveFormResponses(formResponses);
    setLiveSessions(sessions);
    setLiveNotifications(incomingNotifs);
    setLiveStaffAdmins(staffAdmins);
    setLiveAttendance(attendance);
    if (data.settings) setLiveSettings(data.settings);
    if (typeof data.syncVersion === "number") {
      syncVersionRef.current = data.syncVersion;
    }

    if (hasLoadedLiveRef.current && silent && accountRef.current) {
      const acct = accountRef.current;
      const stuProfile = acct.role === "student"
        ? students.find((s) => s.id === acct.studentDocId) ||
          students.find((s) => s.email?.toLowerCase() === acct.email?.toLowerCase()) ||
          null
        : null;
      for (const n of incomingNotifs) {
        if (!n?.id || seenNotifIdsRef.current.has(n.id) || n.read) continue;
        const visible = isNotificationVisibleForAccount(n, {
          role: acct.role,
          uid: acct.uid,
          studentProfile: stuProfile,
          assignments,
          forms,
          announcements,
          sessions
        });
        if (visible) {
          pushNotifAlertRef.current?.(n);
        }
      }
    }
    const nextSeen = new Set(seenNotifIdsRef.current);
    for (const n of incomingNotifs) {
      if (n?.id) nextSeen.add(n.id);
    }
    seenNotifIdsRef.current = nextSeen;
    hasLoadedLiveRef.current = true;
    setDbConnected(true);
  }, []);

  const loadBootstrap = useCallback(async (opts = {}) => {
    const silent = Boolean(opts?.silent);
    if (syncInFlightRef.current) {
      syncQueuedRef.current = true;
      return;
    }
    syncInFlightRef.current = true;
    if (!silent) setDataLoading(true);
    try {
      const data = await campusApi.getBootstrap();
      hydrateBootstrap(data, { silent });
    } catch {
      setDbConnected(false);
    } finally {
      syncInFlightRef.current = false;
      if (!silent) setDataLoading(false);
      if (syncQueuedRef.current) {
        syncQueuedRef.current = false;
        void loadBootstrap({ silent: true });
      }
    }
  }, [hydrateBootstrap]);
  const resetLiveStore = useCallback(() => {
    syncVersionRef.current = 0;
    publicSyncVersionRef.current = 0;
    hasLoadedLiveRef.current = false;
    seenNotifIdsRef.current = new Set();
    setPublicStats(null);
    setLiveBatches([]);
    setLiveStudents([]);
    setLiveAssignments([]);
    setLiveSubmissions([]);
    setLiveAnnouncements([]);
    setLiveForms([]);
    setLiveFormResponses([]);
    setLiveSessions([]);
    setLiveNotifications([]);
    setLiveStaffAdmins([]);
    setLiveAttendance([]);
  }, []);
  const applyLiveSlice = useCallback((storeKey, updater) => {
    switch (storeKey) {
      case "batches":
        setLiveBatches(updater);
        break;
      case "students":
        setLiveStudents(updater);
        break;
      case "assignments":
        setLiveAssignments(updater);
        break;
      case "submissions":
        setLiveSubmissions(updater);
        break;
      case "announcements":
        setLiveAnnouncements(updater);
        break;
      case "forms":
        setLiveForms(updater);
        break;
      case "formResponses":
        setLiveFormResponses(updater);
        break;
      case "sessions":
        setLiveSessions(updater);
        break;
      case "notifications":
        setLiveNotifications(updater);
        break;
      case "staffAdmins":
        setLiveStaffAdmins(updater);
        break;
      case "attendance":
        setLiveAttendance(updater);
        break;
      case "settings":
        setLiveSettings(updater);
        break;
      default:
        break;
    }
  }, []);
  const isLive = mode === "live";
  const isPublicLive = mode === "signed_out" && dbConnected === true;
  const batches = isLive || isPublicLive ? liveBatches : previewStore.batches;
  const students = isLive ? liveStudents : isPublicLive ? [] : previewStore.students;
  const assignments = isLive || isPublicLive ? liveAssignments : previewStore.assignments;
  const submissions = isLive ? liveSubmissions : isPublicLive ? [] : previewStore.submissions;
  const announcements = isLive || isPublicLive ? liveAnnouncements : previewStore.announcements;
  const forms = isLive || isPublicLive ? liveForms : previewStore.forms;
  const formResponses = isLive ? liveFormResponses : isPublicLive ? [] : previewStore.formResponses;
  const sessions = isLive ? liveSessions : isPublicLive ? [] : previewStore.sessions;
  const notifications = isLive ? liveNotifications : isPublicLive ? [] : previewStore.notifications;
  const staffAdmins = isLive ? liveStaffAdmins : isPublicLive ? [] : previewStore.staffAdmins;
  const attendance = isLive ? liveAttendance : isPublicLive ? [] : previewStore.attendance || [];
  const settings = isLive || isPublicLive ? liveSettings : previewStore.settings;
  const activeClass = useMemo(
    () => batches.find((b) => b.id === activeClassId) || null,
    [activeClassId, batches]
  );
  const effectiveAccount = useMemo(() => {
    if (mode === "live") return account;
    if (mode === "preview") {
      return {
        uid: previewRole === "teacher" ? "preview_teacher" : `preview_${previewStudentId}`,
        email: previewRole === "teacher" ? "shaheer.dev.ali@gmail.com" : "bilal.ahmed@students.smit.edu",
        displayName: previewRole === "teacher" ? "Shaheer Ali (Preview)" : "Student Preview",
        role: previewRole,
        profileCompleted: true,
        twoFactorEnabled: false,
        twoFactorUpdatedAt: "",
        studentDocId: previewRole === "student" ? previewStudentId : void 0
      };
    }
    return null;
  }, [account, mode, previewRole, previewStudentId]);
  const currentStudentProfile = useMemo(() => {
    if (!effectiveAccount || effectiveAccount.role !== "student") return null;
    return students.find((s) => s.id === effectiveAccount.studentDocId) || students.find((s) => s.email.toLowerCase() === effectiveAccount.email.toLowerCase()) || null;
  }, [effectiveAccount, students]);
  const auth = useCampusAuth({
    setMode,
    setAccount,
    setPreviewRole,
    setPreviewStudentId,
    setPreviewStore,
    setDbConnected,
    pushToast: overlay.pushToast,
    requestConfirm: overlay.requestConfirm,
    hydrateBootstrap,
    loadBootstrap,
    resetLiveStore,
    mode,
    account: effectiveAccount,
    students,
    staffAdmins,
    activeClassName: activeClass?.name || "All Batches"
  });
  const resolvedAccount = useMemo(() => {
    if (!effectiveAccount) return null;
    if (mode === "preview" && auth.previewTwoFactor) {
      return {
        ...effectiveAccount,
        twoFactorEnabled: auth.previewTwoFactor.enabled,
        twoFactorUpdatedAt: auth.previewTwoFactor.updatedAt
      };
    }
    return effectiveAccount;
  }, [auth.previewTwoFactor, effectiveAccount, mode]);
  const actions = useCampusActions({
    mode,
    account: effectiveAccount,
    currentStudentProfile,
    batches,
    students,
    assignments,
    submissions,
    announcements,
    forms,
    formResponses,
    sessions,
    notifications,
    staffAdmins,
    attendance,
    settings,
    setPreviewStore,
    applyLiveSlice,
    loadBootstrap,
    pushToast: overlay.pushToast,
    requestConfirm: overlay.requestConfirm
  });
  useEffect(() => {
    if (mode !== "live" || !account?.uid) return;
    let disposed = false;
    let sseSource = null;
    let sseErrorCount = 0;
    const checkSyncVersion = async () => {
      if (disposed || document.hidden || (typeof navigator !== "undefined" && !navigator.onLine)) return;
      try {
        const state = await campusApi.getSyncState();
        if (disposed) return;
        const remoteVersion = typeof state?.version === "number" ? state.version : 0;
        if (!hasLoadedLiveRef.current || remoteVersion !== syncVersionRef.current) {
          await loadBootstrap({ silent: true });
        }
      } catch {
      }
    };
    let channel = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel("smit_edu_realtime_v1");
        channel.onmessage = () => {
          if (!disposed) void loadBootstrap({ silent: true });
        };
      } catch {
      }
    }
    const token = getAuthToken();
    if (token && dbConnected === true && typeof EventSource !== "undefined") {
      try {
        sseSource = new EventSource(campusApi.getEventStreamUrl(token));
        sseSource.addEventListener("portal-update", () => {
          sseErrorCount = 0;
          if (!disposed) void loadBootstrap({ silent: true });
        });
        sseSource.addEventListener("connected", () => {
          sseErrorCount = 0;
        });
        sseSource.onerror = () => {
          sseErrorCount += 1;
          if (sseErrorCount >= 2 && sseSource) {
            sseSource.close();
            sseSource = null;
          }
        };
      } catch {
      }
    }
    const pollIntervalMs = sseSource ? 5000 : 2500;
    const intervalId = window.setInterval(() => {
      void checkSyncVersion();
    }, pollIntervalMs);
    const onVisibility = () => {
      if (!document.hidden) void checkSyncVersion();
    };
    const onFocus = () => {
      void checkSyncVersion();
    };
    const onOnline = () => {
      void loadBootstrap({ silent: true });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      if (sseSource) sseSource.close();
      if (channel) channel.close();
    };
  }, [account?.uid, dbConnected, loadBootstrap, mode]);
  const retryConnection = useCallback(async () => {
    const ok = await testServerConnection();
    setDbConnected(ok);
    if (ok && mode === "live") await loadBootstrap();
    return ok;
  }, [loadBootstrap, mode]);
  const triggerAdminAutoBackupNow = useCallback(() => {
    const payload = createAdminBackupPayload({
      createdBy: effectiveAccount?.displayName || "Admin",
      sourceMode: mode === "live" ? "live" : "preview",
      data: {
        batches,
        students,
        assignments,
        submissions,
        announcements,
        forms,
        formResponses,
        sessions,
        notifications,
        staffAdmins,
        settings
      }
    });
    const next = saveLocalAutoBackup(ADMIN_AUTOBACKUP_STORAGE_KEY, payload);
    setAdminAutoBackups(next);
    overlay.pushToast("Snapshot saved locally.", "success");
  }, [
    announcements,
    assignments,
    batches,
    effectiveAccount?.displayName,
    formResponses,
    forms,
    mode,
    notifications,
    overlay,
    sessions,
    settings,
    staffAdmins,
    students,
    submissions
  ]);
  const downloadAdminBackup = useCallback(() => {
    const payload = createAdminBackupPayload({
      createdBy: effectiveAccount?.displayName || "Admin",
      sourceMode: mode === "live" ? "live" : "preview",
      data: {
        batches,
        students,
        assignments,
        submissions,
        announcements,
        forms,
        formResponses,
        sessions,
        notifications,
        staffAdmins,
        settings
      }
    });
    downloadBackupJson(`smit-edu-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`, payload);
  }, [
    announcements,
    assignments,
    batches,
    effectiveAccount?.displayName,
    formResponses,
    forms,
    mode,
    notifications,
    sessions,
    settings,
    staffAdmins,
    students,
    submissions
  ]);
  const buildCurrentStudentBackup = useCallback(() => {
    return createStudentBackupPayload({
      studentProfile: currentStudentProfile,
      accountUid: resolvedAccount?.uid,
      accountEmail: resolvedAccount?.email,
      accountName: resolvedAccount?.displayName,
      batches,
      assignments,
      submissions,
      announcements,
      forms,
      formResponses,
      sessions
    });
  }, [
    announcements,
    assignments,
    batches,
    currentStudentProfile,
    formResponses,
    forms,
    resolvedAccount?.displayName,
    resolvedAccount?.email,
    resolvedAccount?.uid,
    sessions,
    submissions
  ]);
  const saveStudentBackupSnapshot = useCallback(() => {
    const payload = buildCurrentStudentBackup();
    const record = {
      id: makeId("stubkp"),
      createdAt: payload.createdAt,
      summary: `${payload.counts.submissions} submissions · ${payload.counts.assignments} assignments · ${payload.counts.formResponses} forms`,
      payload
    };
    const next = saveLocalAutoBackup(STUDENT_AUTOBACKUP_STORAGE_KEY, record);
    setStudentAutoBackups(next);
    overlay.pushToast("Personal backup snapshot saved.", "success");
    return record;
  }, [buildCurrentStudentBackup, overlay]);
  const downloadStudentBackup = useCallback(() => {
    const payload = buildCurrentStudentBackup();
    const fileTag = currentStudentProfile?.studentId || "account";
    downloadBackupJson(`smit-student-backup-${fileTag}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`, payload);
    const record = {
      id: makeId("stubkp"),
      createdAt: payload.createdAt,
      summary: `${payload.counts.submissions} submissions · ${payload.counts.assignments} assignments · ${payload.counts.formResponses} forms`,
      payload
    };
    const next = saveLocalAutoBackup(STUDENT_AUTOBACKUP_STORAGE_KEY, record);
    setStudentAutoBackups(next);
    overlay.pushToast("Personal backup downloaded (.json).", "success");
  }, [buildCurrentStudentBackup, currentStudentProfile?.studentId, overlay]);
  const restoreStudentBackupProfile = useCallback(async (backupPayload) => {
    const restoredProfile = backupPayload?.data?.profile;
    if (!restoredProfile || typeof restoredProfile !== "object") {
      overlay.pushToast("Backup file does not contain a student profile record.", "error");
      return { ok: false };
    }
    const merged = {
      ...currentStudentProfile,
      fullName: String(restoredProfile.fullName || currentStudentProfile?.fullName || "").trim(),
      fatherName: String(restoredProfile.fatherName || "").trim(),
      whatsapp: String(restoredProfile.whatsapp || "").trim(),
      address: String(restoredProfile.address || "").trim(),
      city: String(restoredProfile.city || "").trim(),
      gender: String(restoredProfile.gender || "").trim(),
      bio: String(restoredProfile.bio || "").trim(),
      avatarUrl: typeof restoredProfile.avatarUrl === "string" ? restoredProfile.avatarUrl : currentStudentProfile?.avatarUrl || "",
      studentId: currentStudentProfile?.studentId || restoredProfile.studentId,
      course: currentStudentProfile?.course || restoredProfile.course,
      batchId: currentStudentProfile?.batchId || restoredProfile.batchId,
      batchName: currentStudentProfile?.batchName || restoredProfile.batchName,
      batchNumber: currentStudentProfile?.batchNumber || restoredProfile.batchNumber,
      session: currentStudentProfile?.session || restoredProfile.session
    };
    await actions.completeStudentOnboarding(merged);
    overlay.pushToast("Profile restored from backup successfully!", "success");
    return { ok: true, profile: merged };
  }, [actions, currentStudentProfile, overlay]);
  const value = {
    authReady: auth.authReady,
    firebaseUser: resolvedAccount,
    account: resolvedAccount,
    mode,
    ...auth,
    batches,
    students,
    assignments,
    submissions,
    announcements,
    forms,
    formResponses,
    sessions,
    notifications,
    staffAdmins,
    attendance,
    settings,
    publicStats,
    currentStudentProfile,
    dataLoading,
    dbConnected,
    isOnline,
    pendingOfflineWrites: 0,
    retryConnection,
    pushToast: overlay.pushToast,
    requestConfirm: overlay.requestConfirm,
    browserPushStatus: overlay.browserPushStatus,
    requestBrowserPushPermission: overlay.requestBrowserPushPermission,
    registerNotificationClickHandler: overlay.registerNotificationClickHandler,
    adminAutoBackups,
    studentAutoBackups,
    triggerAdminAutoBackupNow,
    downloadAdminBackup,
    downloadStudentBackup,
    saveStudentBackupSnapshot,
    restoreStudentBackupProfile,
    activeClassId,
    activeClass,
    setActiveClassId,
    ...actions
  };
  const overlayValue = {
    toasts: overlay.toasts,
    dismissToast: overlay.dismissToast,
    confirmState: overlay.confirmState,
    resolveConfirm: overlay.resolveConfirm,
    pushAlerts: overlay.pushAlerts,
    dismissPushAlert: overlay.dismissPushAlert
  };
  return <CampusContext.Provider value={value}>
      <CampusUiOverlayContext.Provider value={overlayValue}>{children}</CampusUiOverlayContext.Provider>
    </CampusContext.Provider>;
}
function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error("useCampus must be used inside CampusProvider");
  return ctx;
}
function useCampusOverlay() {
  const ctx = useContext(CampusUiOverlayContext);
  if (!ctx) throw new Error("useCampusOverlay must be used inside CampusProvider");
  return ctx;
}
export {
  CampusProvider,
  makeId,
  useCampus,
  useCampusOverlay
};
