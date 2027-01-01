import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  changeCurrentUserPassword,
  createStaffAuthUser,
  createStudentAuthUser,
  db,
  getAuthErrorMessage,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
  resendVerificationForCredentials,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from '../lib/firebase';
import {
  DEFAULT_SETTINGS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ASSIGNMENTS,
  INITIAL_BATCHES,
  INITIAL_FORM_RESPONSES,
  INITIAL_FORMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SESSIONS,
  INITIAL_STUDENTS,
  INITIAL_SUBMISSIONS,
  TEACHER_AVATAR_IMAGE,
} from '../data/seedData';
import {
  deduplicateSubmissionsByStudentAndAssignment,
  filterVisibleStaffAdmins,
  isDeveloperAdminEmail,
  isNotificationVisibleForAccount,
  stripUndefined,
} from '../utils/academicLogic';
import {
  ADMIN_AUTOBACKUP_STORAGE_KEY,
  compactAdminBackupForLocalStorage,
  compactStudentBackupForLocalStorage,
  createAdminBackupPayload,
  createStudentBackupPayload,
  downloadBackupJson,
  loadLocalAutoBackups,
  saveLocalAutoBackup,
  STUDENT_AUTOBACKUP_STORAGE_KEY,
  type AdminBackupPayload,
  type AutoBackupRecord,
  type StudentBackupPayload,
} from '../utils/backupLogic';
import {
  logSecurityEvent,
  sharedLoginThrottle,
  validatePasswordStrength,
} from '../utils/security';
import type {
  Announcement,
  Assignment,
  Batch,
  CampusSession,
  FormDefinition,
  FormResponse,
  NotificationItem,
  StaffAdmin,
  StudentProfile,
  Submission,
  UserAccount,
  UserRole,
  WorkspaceSettings,
} from '../types/academic';

const PREVIEW_STORAGE_KEY = 'smit_edu_preview_state_v2';
const SESSION_CACHE_KEY = 'smit_edu_session_cache_v1';
const DATA_CACHE_KEY = 'smit_edu_data_cache_v1';
const ACTIVE_CLASS_STORAGE_KEY = 'smit_edu_active_class_v1';

interface CachedSession {
  mode: 'firebase' | 'preview';
  account: UserAccount;
  savedAt: number;
}

interface CachedCampusData {
  uid: string;
  batches: Batch[];
  students: StudentProfile[];
  assignments: Assignment[];
  submissions: Submission[];
  announcements: Announcement[];
  forms: FormDefinition[];
  formResponses: FormResponse[];
  sessions: CampusSession[];
  notifications: NotificationItem[];
  staffAdmins: StaffAdmin[];
  settings: WorkspaceSettings;
}

function loadCachedSession(): CachedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSession>;
    if (
      (parsed.mode === 'firebase' || parsed.mode === 'preview') &&
      parsed.account &&
      typeof parsed.account.uid === 'string' &&
      (parsed.account.role === 'student' || parsed.account.role === 'teacher')
    ) {
      return parsed as CachedSession;
    }
    return null;
  } catch {
    return null;
  }
}

function saveCachedSession(session: CachedSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_CACHE_KEY);
    } else {
      localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage quota errors
  }
}

function loadCachedCampusData(uid?: string): Partial<CachedCampusData> | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(DATA_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedCampusData>;
    if (parsed.uid !== uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function compactImageForCache(val?: string): string | undefined {
  if (!val) return undefined;
  return val.startsWith('data:') ? undefined : val;
}

function saveCachedCampusData(data: CachedCampusData | null): void {
  try {
    if (!data) {
      localStorage.removeItem(DATA_CACHE_KEY);
    } else {
      const lightweight: CachedCampusData = {
        ...data,
        students: data.students.map((s) =>
          s.avatarUrl?.startsWith('data:') ? { ...s, avatarUrl: undefined } : s
        ),
        announcements: data.announcements.map((a) => ({
          ...a,
          imageUrl: compactImageForCache(a.imageUrl),
          attachments: a.attachments?.map((att) =>
            att.url?.startsWith('data:') ? { ...att, url: '' } : att
          ),
        })),
        forms: data.forms.map((f) => ({
          ...f,
          bannerUrl: compactImageForCache(f.bannerUrl),
          questions: f.questions.map((q) =>
            q.imageUrl?.startsWith('data:') ? { ...q, imageUrl: undefined } : q
          ),
        })),
      };
      localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(lightweight));
    }
  } catch {
    // ignore storage quota errors
  }
}

const DEFAULT_STAFF_OWNER: StaffAdmin = {
  id: 'staff_owner',
  fullName: 'Sir Tatheer',
  email: BOOTSTRAPPED_ADMIN_EMAIL,
  staffRole: 'admin',
  title: 'Lead Instructor & Primary Admin',
  status: 'active',
  isOwner: true,
  addedBy: 'System',
  createdAt: '2026-01-01T00:00:00.000Z',
};

interface PreviewState {
  batches: Batch[];
  students: StudentProfile[];
  assignments: Assignment[];
  submissions: Submission[];
  announcements: Announcement[];
  forms: FormDefinition[];
  formResponses: FormResponse[];
  sessions: CampusSession[];
  notifications: NotificationItem[];
  staffAdmins: StaffAdmin[];
  settings: WorkspaceSettings;
}

function defaultPreviewState(): PreviewState {
  return {
    batches: INITIAL_BATCHES,
    students: INITIAL_STUDENTS,
    assignments: INITIAL_ASSIGNMENTS,
    submissions: INITIAL_SUBMISSIONS,
    announcements: INITIAL_ANNOUNCEMENTS,
    forms: INITIAL_FORMS,
    formResponses: INITIAL_FORM_RESPONSES,
    sessions: INITIAL_SESSIONS,
    notifications: INITIAL_NOTIFICATIONS,
    staffAdmins: [DEFAULT_STAFF_OWNER],
    settings: DEFAULT_SETTINGS,
  };
}

function loadPreviewState(): PreviewState {
  try {
    const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (!raw) return defaultPreviewState();
    const parsed = JSON.parse(raw) as Partial<PreviewState>;
    return {
      batches: Array.isArray(parsed.batches) ? parsed.batches : INITIAL_BATCHES,
      students: Array.isArray(parsed.students) ? parsed.students : INITIAL_STUDENTS,
      assignments: Array.isArray(parsed.assignments) ? parsed.assignments : INITIAL_ASSIGNMENTS,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : INITIAL_SUBMISSIONS,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : INITIAL_ANNOUNCEMENTS,
      forms: Array.isArray(parsed.forms) ? parsed.forms : INITIAL_FORMS,
      formResponses: Array.isArray(parsed.formResponses) ? parsed.formResponses : INITIAL_FORM_RESPONSES,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : INITIAL_SESSIONS,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : INITIAL_NOTIFICATIONS,
      staffAdmins:
        Array.isArray(parsed.staffAdmins) && parsed.staffAdmins.length > 0
          ? parsed.staffAdmins
          : [DEFAULT_STAFF_OWNER],
      settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : DEFAULT_SETTINGS,
    };
  } catch {
    return defaultPreviewState();
  }
}

export type BrowserPushStatus = 'unsupported' | 'default' | 'granted' | 'denied';

export interface ToastMessage {
  id: string;
  title: string;
  variant: 'success' | 'error' | 'info';
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
}

interface CampusContextValue {
  // Auth & Mode
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  account: UserAccount | null;
  mode: 'signed_out' | 'firebase' | 'preview';
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  loginWithEmailPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginAdminWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; needsVerification?: boolean }>;
  loginAdminWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  resendAdminVerificationEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; alreadyVerified?: boolean }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  changeStudentPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  provisionStudentAccount: (payload: {
    fullName: string;
    email: string;
    session: string;
    batchName: string;
    studentId: string;
    whatsapp: string;
    avatarUrl?: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  enterPreview: (role: UserRole) => void;
  switchPreviewStudent: (studentId: string) => void;
  logout: () => Promise<void>;

  // Data
  batches: Batch[];
  students: StudentProfile[];
  assignments: Assignment[];
  submissions: Submission[];
  announcements: Announcement[];
  forms: FormDefinition[];
  formResponses: FormResponse[];
  sessions: CampusSession[];
  notifications: NotificationItem[];
  staffAdmins: StaffAdmin[];
  settings: WorkspaceSettings;
  currentStudentProfile: StudentProfile | null;
  dataLoading: boolean;
  dbConnected: boolean | null;
  isOnline: boolean;
  pendingOfflineWrites: number;
  retryConnection: () => Promise<boolean>;
  pushToast: (title: string, variant?: ToastMessage['variant']) => void;
  requestConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  browserPushStatus: BrowserPushStatus;
  requestBrowserPushPermission: () => Promise<BrowserPushStatus>;
  registerNotificationClickHandler: (handler: (n: NotificationItem) => void) => () => void;

  // Backups & Workspace Reset
  adminAutoBackups: Array<AutoBackupRecord<AdminBackupPayload>>;
  studentAutoBackups: Array<AutoBackupRecord<StudentBackupPayload>>;
  triggerAdminAutoBackupNow: () => void;
  downloadAdminBackup: () => void;
  restoreAdminBackup: (backup: AdminBackupPayload) => Promise<boolean>;
  downloadStudentBackup: () => void;
  clearAllCampusData: () => Promise<boolean>;

  // Active class filter for Admin Panel multi-class workspace
  activeClassId: string;
  activeClass: Batch | null;
  setActiveClassId: (classId: string) => void;

  // Actions
  seedSampleData: () => Promise<void>;
  resetPreviewData: () => void;
  completeStudentOnboarding: (updates: Partial<StudentProfile>) => Promise<void>;
  saveStudent: (student: StudentProfile, isNew: boolean) => Promise<void>;
  bulkUpdateStudents: (ids: string[], patch: Partial<StudentProfile>) => Promise<void>;
  bulkDeleteStudents: (ids: string[]) => Promise<boolean>;
  importStudentsBatch: (list: StudentProfile[]) => Promise<void>;
  deleteStudent: (id: string) => Promise<boolean>;
  saveBatch: (batch: Batch) => Promise<void>;
  deleteBatch: (id: string, opts?: { skipConfirm?: boolean }) => Promise<boolean>;
  saveAssignment: (assignment: Assignment, notify?: boolean) => Promise<void>;
  updateAssignmentSchedule: (
    assignmentId: string,
    updates: { startAt: string; deadlineAt: string; presentationAt?: string }
  ) => Promise<void>;
  deleteAssignment: (id: string) => Promise<boolean>;
  submitAssignment: (submission: Submission) => Promise<void>;
  unsubmitAssignment: (submissionId: string) => Promise<boolean>;
  toggleSubmissionCheck: (submissionId: string, checked: boolean) => Promise<void>;
  evaluateSubmission: (
    submissionId: string,
    updates: Pick<Submission, 'evaluationStatus' | 'marks' | 'rubricScores' | 'feedback' | 'evaluatedBy'>
  ) => Promise<void>;
  saveAnnouncement: (announcement: Announcement, notify?: boolean) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<boolean>;
  saveForm: (form: FormDefinition) => Promise<void>;
  deleteForm: (id: string) => Promise<boolean>;
  submitFormResponse: (response: FormResponse) => Promise<void>;
  updateFormResponse: (id: string, updates: Partial<FormResponse>) => Promise<void>;
  deleteFormResponse: (id: string) => Promise<boolean>;
  saveSession: (session: CampusSession, notify?: boolean) => Promise<void>;
  deleteSession: (id: string) => Promise<boolean>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  saveSettings: (next: WorkspaceSettings) => Promise<void>;
  addStaffAdmin: (payload: {
    fullName: string;
    email: string;
    password?: string;
    title: string;
    staffRole: StaffAdmin['staffRole'];
    skipVerificationEmail?: boolean;
  }) => Promise<{
    ok: boolean;
    error?: string;
    createdNewAuth?: boolean;
    passwordApplied?: boolean;
    resetEmailSent?: boolean;
    verificationEmailSent?: boolean;
    emailAlreadyInUse?: boolean;
    staffEmail?: string;
    staffName?: string;
  }>;
  updateStaffAdmin: (staff: StaffAdmin) => Promise<void>;
  removeStaffAdmin: (staff: StaffAdmin) => Promise<boolean>;
}

interface CampusUiOverlayContextValue {
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  confirmState: ConfirmDialogOptions | null;
  resolveConfirm: (confirmed: boolean) => void;
  pushAlerts: NotificationItem[];
  dismissPushAlert: (id: string) => void;
}

const CampusContext = createContext<CampusContextValue | null>(null);
const CampusUiOverlayContext = createContext<CampusUiOverlayContextValue | null>(null);

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const initialSessionRef = useRef<CachedSession | null>(loadCachedSession());
  const initialDataRef = useRef<Partial<CachedCampusData> | null>(
    initialSessionRef.current?.mode === 'firebase'
      ? loadCachedCampusData(initialSessionRef.current.account.uid)
      : null
  );

  // Render immediately on Frame 1 using cached session & data while Firebase Auth syncs silently in background
  const [authReady, setAuthReady] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(() => initialSessionRef.current?.account ?? null);
  const [mode, setMode] = useState<'signed_out' | 'firebase' | 'preview'>(
    () => initialSessionRef.current?.mode ?? 'signed_out'
  );
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const manualAuthFlowRef = useRef(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [dbConnected, setDbConnected] = useState<boolean | null>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? false : null
  );
  const [pendingOfflineWrites, setPendingOfflineWrites] = useState(0);

  // Local preview store (used only before real Firebase login or in explicit preview mode)
  const [previewStore, setPreviewStore] = useState<PreviewState>(() => loadPreviewState());
  const [previewStudentId, setPreviewStudentId] = useState<string>(INITIAL_STUDENTS[0]?.id || 'stu_01');
  const [activeClassId, setActiveClassIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_CLASS_STORAGE_KEY) || 'all';
    } catch {
      return 'all';
    }
  });
  const setActiveClassId = useCallback((classId: string) => {
    const next = classId || 'all';
    setActiveClassIdState(next);
    try {
      localStorage.setItem(ACTIVE_CLASS_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  // Live Firestore store (pre-hydrated from persistent cache for 0ms portal entry)
  const [fbBatches, setFbBatches] = useState<Batch[]>(() => initialDataRef.current?.batches ?? []);
  const [fbStudents, setFbStudents] = useState<StudentProfile[]>(() => initialDataRef.current?.students ?? []);
  const [fbAssignments, setFbAssignments] = useState<Assignment[]>(() => initialDataRef.current?.assignments ?? []);
  const [fbSubmissions, setFbSubmissions] = useState<Submission[]>(() => initialDataRef.current?.submissions ?? []);
  const [fbAnnouncements, setFbAnnouncements] = useState<Announcement[]>(
    () => initialDataRef.current?.announcements ?? []
  );
  const [fbForms, setFbForms] = useState<FormDefinition[]>(() => initialDataRef.current?.forms ?? []);
  const [fbFormResponses, setFbFormResponses] = useState<FormResponse[]>(
    () => initialDataRef.current?.formResponses ?? []
  );
  const [fbSessions, setFbSessions] = useState<CampusSession[]>(() => initialDataRef.current?.sessions ?? []);
  const [fbNotifications, setFbNotifications] = useState<NotificationItem[]>(
    () => initialDataRef.current?.notifications ?? []
  );
  const [fbStaffAdmins, setFbStaffAdmins] = useState<StaffAdmin[]>(() => initialDataRef.current?.staffAdmins ?? []);
  const [fbSettings, setFbSettings] = useState<WorkspaceSettings>(
    () => initialDataRef.current?.settings ?? DEFAULT_SETTINGS
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmDialogOptions | null>(null);
  const confirmResolverRef = useRef<((confirmed: boolean) => void) | null>(null);
  const latestDataRef = useRef<{
    students: StudentProfile[];
    batches: Batch[];
    assignments: Assignment[];
    announcements: Announcement[];
    forms: FormDefinition[];
    formResponses: FormResponse[];
    sessions: CampusSession[];
    submissions: Submission[];
    staffAdmins: StaffAdmin[];
  }>({
    students: [],
    batches: [],
    assignments: [],
    announcements: [],
    forms: [],
    formResponses: [],
    sessions: [],
    submissions: [],
    staffAdmins: [],
  });
  latestDataRef.current = {
    students: mode === 'firebase' ? fbStudents : previewStore.students,
    batches: mode === 'firebase' ? fbBatches : previewStore.batches,
    assignments: mode === 'firebase' ? fbAssignments : previewStore.assignments,
    announcements: mode === 'firebase' ? fbAnnouncements : previewStore.announcements,
    forms: mode === 'firebase' ? fbForms : previewStore.forms,
    formResponses: mode === 'firebase' ? fbFormResponses : previewStore.formResponses,
    sessions: mode === 'firebase' ? fbSessions : previewStore.sessions,
    submissions: mode === 'firebase' ? fbSubmissions : previewStore.submissions,
    staffAdmins: mode === 'firebase' ? fbStaffAdmins : previewStore.staffAdmins,
  };

  const requestConfirm = useCallback((options: ConfirmDialogOptions): Promise<boolean> => {
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
    }
    setConfirmState(options);
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
    });
  }, []);

  const resolveConfirm = useCallback((confirmed: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    if (resolver) resolver(confirmed);
  }, []);

  const [pushAlerts, setPushAlerts] = useState<NotificationItem[]>([]);
  const [browserPushStatus, setBrowserPushStatus] = useState<BrowserPushStatus>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission as BrowserPushStatus;
  });

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const baselineKeyRef = useRef<string>('');
  const notifClickHandlerRef = useRef<((n: NotificationItem) => void) | null>(null);

  const registerNotificationClickHandler = useCallback((handler: (n: NotificationItem) => void) => {
    notifClickHandlerRef.current = handler;
    return () => {
      if (notifClickHandlerRef.current === handler) {
        notifClickHandlerRef.current = null;
      }
    };
  }, []);

  const dismissPushAlert = useCallback((id: string) => {
    setPushAlerts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((title: string, variant: ToastMessage['variant'] = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, title, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestBrowserPushPermission = useCallback(async (): Promise<BrowserPushStatus> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPushStatus('unsupported');
      return 'unsupported';
    }
    try {
      const result = (await window.Notification.requestPermission()) as BrowserPushStatus;
      setBrowserPushStatus(result);
      if (result === 'granted') {
        pushToast('Browser push alerts enabled for SMIT Edu.');
      } else if (result === 'denied') {
        pushToast('Browser notifications blocked. In-app push banners remain active.', 'info');
      }
      return result;
    } catch {
      return browserPushStatus;
    }
  }, [browserPushStatus, pushToast]);

  const retryConnection = useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setDbConnected(false);
      pushToast('No internet connection detected. Offline mode stays active.', 'error');
      return false;
    }
    setIsOnline(true);
    const ok = await testConnection();
    setDbConnected(ok);
    if (ok) {
      pushToast('Internet connection restored. Pending offline changes sync automatically.', 'success');
    } else {
      pushToast('Server unreachable right now. Offline cache remains active.', 'info');
    }
    return ok;
  }, [pushToast]);

  const commitFirestoreMutation = useCallback(
    async (
      writePromise: Promise<unknown>,
      onRollback: () => void,
      opType: OperationType,
      path: string,
      errorToast: string
    ): Promise<boolean> => {
      setPendingOfflineWrites((c) => c + 1);
      const tracked = writePromise.then(
        () => {
          setPendingOfflineWrites((c) => Math.max(0, c - 1));
          return { ok: true as const };
        },
        (err) => {
          setPendingOfflineWrites((c) => Math.max(0, c - 1));
          return { ok: false as const, err };
        }
      );

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        void tracked.then((res) => {
          if (!res.ok) {
            onRollback();
            pushToast(errorToast, 'error');
          }
        });
        return true;
      }

      const outcome = await Promise.race([
        tracked,
        new Promise<{ ok: 'queued' }>((resolve) =>
          window.setTimeout(() => resolve({ ok: 'queued' }), 350)
        ),
      ]);

      if (outcome.ok === 'queued') {
        void tracked.then((res) => {
          if (!res.ok) {
            onRollback();
            pushToast(errorToast, 'error');
          }
        });
        return true;
      }

      if (!outcome.ok) {
        onRollback();
        pushToast(errorToast, 'error');
        handleFirestoreError(outcome.err, opType, path);
      }
      return true;
    },
    [pushToast]
  );

  // Lock light theme strictly across all portals & remove any residual dark class
  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  // Persist preview store to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(previewStore));
    } catch {
      // ignore
    }
  }, [previewStore]);

  // Persist active session to localStorage so returning visits open the user's portal directly at 0ms
  useEffect(() => {
    if (mode === 'signed_out' || !account) {
      saveCachedSession(null);
    } else {
      saveCachedSession({ mode, account, savedAt: Date.now() });
    }
  }, [account, mode]);

  // Persist live Firebase data snapshot debounced so reopen renders full portal immediately
  useEffect(() => {
    if (mode !== 'firebase' || !account?.uid) return;
    const timer = window.setTimeout(() => {
      saveCachedCampusData({
        uid: account.uid,
        batches: fbBatches,
        students: fbStudents,
        assignments: fbAssignments,
        submissions: fbSubmissions,
        announcements: fbAnnouncements,
        forms: fbForms,
        formResponses: fbFormResponses,
        sessions: fbSessions,
        notifications: fbNotifications,
        staffAdmins: fbStaffAdmins,
        settings: fbSettings,
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    account?.uid,
    fbAnnouncements,
    fbAssignments,
    fbBatches,
    fbFormResponses,
    fbForms,
    fbNotifications,
    fbSessions,
    fbSettings,
    fbStaffAdmins,
    fbStudents,
    fbSubmissions,
    mode,
  ]);

  // Live online / offline network status + startup Firestore connectivity check
  useEffect(() => {
    let active = true;
    let reconnectTimer: number | null = null;

    const clearTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const probeConnection = (attempt = 0) => {
      void testConnection().then((ok) => {
        if (!active) return;
        if (ok) {
          setDbConnected(true);
        } else if (typeof navigator !== 'undefined' && navigator.onLine && attempt < 1) {
          reconnectTimer = window.setTimeout(() => probeConnection(attempt + 1), 1500);
        } else {
          setDbConnected(false);
        }
      });
    };

    const syncNetwork = (isInitial = false) => {
      clearTimer();
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(onlineNow);
      if (!onlineNow) {
        setDbConnected(false);
        return;
      }
      if (isInitial) {
        probeConnection(0);
      } else {
        reconnectTimer = window.setTimeout(() => probeConnection(0), 600);
      }
    };

    const onOnline = () => syncNetwork(false);
    const onOffline = () => syncNetwork(false);

    syncNetwork(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      active = false;
      clearTimer();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const resolveAuthorizedAccount = useCallback(
    async (
      user: FirebaseUser
    ): Promise<{ allowed: boolean; account?: UserAccount; error?: string }> => {
      const isAdminEmail =
        isBootstrappedAdminEmail(user.email) && user.emailVerified;

      let existingUserDoc: UserAccount | null = null;
      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          existingUserDoc = snap.data() as UserAccount;
        }
      } catch {
        existingUserDoc = null;
      }

      if (isAdminEmail || existingUserDoc?.role === 'teacher') {
        if (isAdminEmail && !user.emailVerified) {
          return {
            allowed: false,
            error:
              'Please verify your primary owner email address using the link sent to your inbox before signing in.',
          };
        }
        const teacherAccount: UserAccount = stripUndefined({
          ...(existingUserDoc || {}),
          uid: user.uid,
          email: existingUserDoc?.email || user.email || '',
          displayName:
            existingUserDoc?.displayName ||
            user.displayName ||
            (isAdminEmail ? 'Sir Tatheer' : user.email?.split('@')[0] || 'SMIT Admin'),
          photoUrl: existingUserDoc?.photoUrl || user.photoURL || (isAdminEmail ? TEACHER_AVATAR_IMAGE : ''),
          role: 'teacher',
          profileCompleted: true,
          updatedAt: new Date().toISOString(),
        });
        if (!existingUserDoc && isAdminEmail) {
          void setDoc(userRef, teacherAccount).catch(() => {
            // non-blocking
          });
        }
        return { allowed: true, account: teacherAccount };
      }

      // Enforce admin-only allowlist for students
      let matchedStudent: StudentProfile | null = null;
      try {
        const byUid = await getDocs(
          query(collection(db, 'students'), where('uid', '==', user.uid), limit(1))
        );
        if (!byUid.empty) {
          matchedStudent = byUid.docs[0].data() as StudentProfile;
        }
      } catch {
        // continue to verified email check
      }

      if (!matchedStudent && user.emailVerified && user.email) {
        const lowered = user.email.trim().toLowerCase();
        try {
          const byEmailLower = await getDocs(
            query(collection(db, 'students'), where('email', '==', lowered), limit(1))
          );
          if (!byEmailLower.empty) {
            matchedStudent = byEmailLower.docs[0].data() as StudentProfile;
          } else if (lowered !== user.email.trim()) {
            const byEmailRaw = await getDocs(
              query(collection(db, 'students'), where('email', '==', user.email.trim()), limit(1))
            );
            if (!byEmailRaw.empty) {
              matchedStudent = byEmailRaw.docs[0].data() as StudentProfile;
            }
          }
        } catch {
          // treat as unauthorized below
        }
      }

      if (!matchedStudent) {
        return {
          allowed: false,
          error:
            'Your email is not registered by the admin. Please ask Sir Tatheer or your Batch 5 Admin to create your student account.',
        };
      }

      // Link uid on student record if it was pre-added without an Auth uid (email must be verified)
      if (!matchedStudent.uid && user.emailVerified) {
        void updateDoc(doc(db, 'students', matchedStudent.id), {
          uid: user.uid,
        }).catch(() => {
          // non-blocking
        });
      }

      const studentAccount: UserAccount = stripUndefined({
        uid: user.uid,
        email: user.email || matchedStudent.email || '',
        displayName:
          matchedStudent.fullName ||
          existingUserDoc?.displayName ||
          user.displayName ||
          'SMIT Student',
        photoUrl: matchedStudent.avatarUrl || existingUserDoc?.photoUrl || user.photoURL || '',
        role: 'student',
        profileCompleted: true,
        studentDocId: matchedStudent.id,
        updatedAt: new Date().toISOString(),
      });

      if (!existingUserDoc && user.emailVerified) {
        void setDoc(userRef, studentAccount).catch(() => {
          // non-blocking
        });
      }

      return { allowed: true, account: studentAccount };
    },
    []
  );

  // Firebase Auth listener (runs in background without blocking initial UI render)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        if (modeRef.current !== 'preview') {
          setAccount(null);
          setMode('signed_out');
          saveCachedSession(null);
          saveCachedCampusData(null);
        }
        setAuthReady(true);
        return;
      }

      if (manualAuthFlowRef.current) {
        return;
      }

      const isAdminEmail =
        isBootstrappedAdminEmail(user.email) && user.emailVerified;

      try {
        const userRef = doc(db, 'users', user.uid);
        // Check IndexedDB cache first for instantaneous profile lookup
        try {
          const cachedSnap = await getDocFromCache(userRef);
          if (cachedSnap.exists()) {
            const cachedData = cachedSnap.data() as UserAccount;
            setAccount({
              ...cachedData,
              role: isAdminEmail ? 'teacher' : cachedData.role,
            });
            setMode('firebase');
            setAuthReady(true);
          }
        } catch {
          // Cache miss, continue to server verification
        }

        const check = await resolveAuthorizedAccount(user);
        if (!check.allowed || !check.account) {
          await signOutUser();
          setAccount(null);
          setMode('signed_out');
          saveCachedSession(null);
          saveCachedCampusData(null);
          return;
        }

        setAccount(check.account);
        setMode('firebase');
      } catch (err) {
        console.error('Failed to sync user account.');
        if (isAdminEmail) {
          setAccount({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Sir Tatheer',
            photoUrl: user.photoURL || TEACHER_AVATAR_IMAGE,
            role: 'teacher',
            profileCompleted: true,
          });
          setMode('firebase');
        }
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [resolveAuthorizedAccount]);

  // Idle session timeout (60 minutes of inactivity) for live Firebase sessions
  useEffect(() => {
    if (mode !== 'firebase') return;
    const IDLE_TIMEOUT_MS = 60 * 60 * 1000;
    let timer: number | undefined;

    const resetTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        logSecurityEvent('auth.idle_timeout', { role: account?.role || 'unknown' });
        void signOutUser().catch(() => {});
        setAccount(null);
        setMode('signed_out');
        saveCachedSession(null);
        saveCachedCampusData(null);
        pushToast('Signed out after 60 minutes of inactivity for your security.', 'info');
      }, IDLE_TIMEOUT_MS);
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [mode, account?.role, pushToast]);

  const firebaseUid = firebaseUser?.uid || '';
  const firebaseEmail = firebaseUser?.email || '';
  const firebaseEmailVerified = Boolean(firebaseUser?.emailVerified);
  const accountRole = account?.role || '';

  // Live Firestore subscriptions when in firebase mode and auth token is ready
  useEffect(() => {
    if (mode !== 'firebase' || !firebaseUid || !accountRole) return;
    if (!initialDataRef.current || initialDataRef.current.uid !== firebaseUid) {
      setDataLoading(true);
    }
    const isTeacherRole = accountRole === 'teacher';
    const uid = firebaseUid;
    const email = firebaseEmail;

    const unsubs: Array<() => void> = [];

    const subscribe = <T,>(
      path: string,
      qRef: ReturnType<typeof query>,
      setter: (items: T[]) => void
    ) => {
      const unsub = onSnapshot(
        qRef,
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as T) }));
          setter(items);
          setDataLoading(false);
        },
        (error) => {
          setDataLoading(false);
          try {
            handleFirestoreError(error, OperationType.LIST, path);
          } catch {
            // Keep UI alive if a rule denies a collection before teacher seeds data
          }
        }
      );
      unsubs.push(unsub);
    };

    subscribe<Batch>('batches', query(collection(db, 'batches'), limit(50)), setFbBatches);

    if (isTeacherRole) {
      subscribe<StudentProfile>('students', query(collection(db, 'students'), limit(200)), setFbStudents);
    } else {
      let byUidDocs: StudentProfile[] = [];
      let byEmailDocs: StudentProfile[] = [];
      const mergeStudents = () => {
        const merged = new Map<string, StudentProfile>();
        for (const s of byEmailDocs) merged.set(s.id, s);
        for (const s of byUidDocs) merged.set(s.id, s);
        setFbStudents(Array.from(merged.values()));
      };
      const unsubUid = onSnapshot(
        query(collection(db, 'students'), where('uid', '==', uid), limit(5)),
        (snap) => {
          byUidDocs = snap.docs.map((d) => d.data() as StudentProfile);
          mergeStudents();
          setDataLoading(false);
        },
        () => {
          setDataLoading(false);
        }
      );
      unsubs.push(unsubUid);
      if (firebaseEmailVerified && email) {
        const unsubEmail = onSnapshot(
          query(collection(db, 'students'), where('email', '==', email.toLowerCase()), limit(5)),
          (snap) => {
            byEmailDocs = snap.docs.map((d) => d.data() as StudentProfile);
            mergeStudents();
            setDataLoading(false);
          },
          () => {
            setDataLoading(false);
          }
        );
        unsubs.push(unsubEmail);
      }
    }

    subscribe<Assignment>(
      'assignments',
      isTeacherRole
        ? query(collection(db, 'assignments'), limit(100))
        : query(collection(db, 'assignments'), where('status', '==', 'published'), limit(100)),
      setFbAssignments
    );

    subscribe<Submission>(
      'submissions',
      isTeacherRole
        ? query(collection(db, 'submissions'), limit(300))
        : query(collection(db, 'submissions'), where('studentUid', '==', uid), limit(100)),
      setFbSubmissions
    );

    subscribe<Announcement>(
      'announcements',
      isTeacherRole
        ? query(collection(db, 'announcements'), limit(100))
        : query(collection(db, 'announcements'), where('status', '==', 'published'), limit(50)),
      setFbAnnouncements
    );

    subscribe<FormDefinition>(
      'forms',
      isTeacherRole
        ? query(collection(db, 'forms'), limit(100))
        : query(collection(db, 'forms'), where('status', '==', 'published'), limit(50)),
      setFbForms
    );

    subscribe<FormResponse>(
      'form_responses',
      isTeacherRole
        ? query(collection(db, 'form_responses'), limit(300))
        : query(collection(db, 'form_responses'), where('respondentUid', '==', uid), limit(100)),
      setFbFormResponses
    );

    subscribe<CampusSession>('sessions', query(collection(db, 'sessions'), limit(100)), setFbSessions);

    if (isTeacherRole) {
      subscribe<NotificationItem>('notifications', query(collection(db, 'notifications'), limit(100)), setFbNotifications);
    } else {
      let allRoleNotifs: NotificationItem[] = [];
      let uidRoleNotifs: NotificationItem[] = [];
      const mergeNotifs = () => {
        const merged = new Map<string, NotificationItem>();
        for (const item of allRoleNotifs) merged.set(item.id, item);
        for (const item of uidRoleNotifs) merged.set(item.id, item);
        setFbNotifications(Array.from(merged.values()));
      };
      const unsubAll = onSnapshot(
        query(collection(db, 'notifications'), where('recipientRole', '==', 'all'), limit(40)),
        (snap) => {
          allRoleNotifs = snap.docs.map((d) => d.data() as NotificationItem);
          mergeNotifs();
          setDataLoading(false);
        },
        () => {
          setDataLoading(false);
        }
      );
      const unsubMine = onSnapshot(
        query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(40)),
        (snap) => {
          uidRoleNotifs = snap.docs.map((d) => d.data() as NotificationItem);
          mergeNotifs();
          setDataLoading(false);
        },
        () => {
          setDataLoading(false);
        }
      );
      unsubs.push(unsubAll, unsubMine);
    }

    if (isTeacherRole) {
      subscribe<StaffAdmin>('staff_admins', query(collection(db, 'staff_admins'), limit(50)), setFbStaffAdmins);
    }

    const settingsUnsub = onSnapshot(
      doc(db, 'settings', 'campus'),
      (snap) => {
        if (snap.exists()) {
          setFbSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as WorkspaceSettings) });
        }
      },
      () => {
        // ignore missing settings
      }
    );
    unsubs.push(settingsUnsub);

    return () => {
      unsubs.forEach((fn) => {
        try {
          fn();
        } catch {
          // Ignore stream abort errors during teardown
        }
      });
    };
  }, [mode, firebaseUid, firebaseEmail, firebaseEmailVerified, accountRole]);

  const loginWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    manualAuthFlowRef.current = true;
    try {
      const cred = await signInWithGoogle();
      const check = await resolveAuthorizedAccount(cred.user);
      if (!check.allowed || !check.account) {
        await signOutUser();
        setAccount(null);
        setMode('signed_out');
        saveCachedSession(null);
        saveCachedCampusData(null);
        const msg =
          check.error ||
          'Your email is not registered by the admin. Please ask Sir Tatheer or your Batch 5 Admin.';
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
      setFirebaseUser(cred.user);
      setAccount(check.account);
      setMode('firebase');
      pushToast(check.account.role === 'teacher' ? 'Welcome to the Admin Portal' : 'Signed in with Google');
      return { ok: true };
    } catch (err) {
      const msg = getAuthErrorMessage(err);
      pushToast(msg, 'error');
      return { ok: false, error: msg };
    } finally {
      manualAuthFlowRef.current = false;
      setAuthReady(true);
    }
  }, [pushToast, resolveAuthorizedAccount]);

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const normalizedEmail = email.trim().toLowerCase();
      const gate = sharedLoginThrottle.check('student', normalizedEmail);
      if (!gate.allowed) {
        logSecurityEvent('auth.login_throttled', { portal: 'student', retryAfterSec: gate.retryAfterSec });
        return {
          ok: false,
          error: `Too many failed attempts. Please wait ${gate.retryAfterSec} seconds and try again.`,
        };
      }

      manualAuthFlowRef.current = true;
      try {
        const cred = await signInWithEmail(normalizedEmail, password);
        const check = await resolveAuthorizedAccount(cred.user);
        if (!check.allowed || !check.account) {
          await signOutUser();
          setAccount(null);
          setMode('signed_out');
          saveCachedSession(null);
          saveCachedCampusData(null);
          sharedLoginThrottle.recordFailure('student', normalizedEmail);
          logSecurityEvent('auth.access_denied', { portal: 'student' });
          return {
            ok: false,
            error:
              check.error ||
              'This account is not active in SMIT Edu. Please contact the admin.',
          };
        }
        sharedLoginThrottle.recordSuccess('student', normalizedEmail);
        logSecurityEvent('auth.login_success', { portal: 'student', role: check.account.role });
        setFirebaseUser(cred.user);
        setAccount(check.account);
        setMode('firebase');
        pushToast(check.account.role === 'teacher' ? 'Welcome to the Admin Portal' : 'Signed in to SMIT Edu');
        return { ok: true };
      } catch (err) {
        const status = sharedLoginThrottle.recordFailure('student', normalizedEmail);
        logSecurityEvent('auth.login_failed', { portal: 'student', failures: status.failures });
        if (status.locked) {
          return {
            ok: false,
            error: `Too many failed attempts. Please wait ${status.retryAfterSec} seconds and try again.`,
          };
        }
        return { ok: false, error: getAuthErrorMessage(err) };
      } finally {
        manualAuthFlowRef.current = false;
        setAuthReady(true);
      }
    },
    [pushToast, resolveAuthorizedAccount]
  );

  const loginAdminWithEmailPassword = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; needsVerification?: boolean }> => {
      const normalizedEmail = email.trim().toLowerCase();
      const gate = sharedLoginThrottle.check('admin', normalizedEmail);
      if (!gate.allowed) {
        logSecurityEvent('auth.login_throttled', { portal: 'admin', retryAfterSec: gate.retryAfterSec });
        return {
          ok: false,
          error: `Too many failed attempts. Please wait ${gate.retryAfterSec} seconds and try again.`,
        };
      }

      manualAuthFlowRef.current = true;
      try {
        const cred = await signInWithEmail(normalizedEmail, password);
        const user = cred.user;
        const isBootstrappedEmail = isBootstrappedAdminEmail(user.email);
        const isBootstrappedAdmin = isBootstrappedEmail && user.emailVerified;

        let existingUserDoc: UserAccount | null = null;
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            existingUserDoc = snap.data() as UserAccount;
          }
        } catch {
          existingUserDoc = null;
        }

        if (isBootstrappedEmail && existingUserDoc?.role !== 'teacher' && !user.emailVerified) {
          await signOutUser();
          setAccount(null);
          setMode('signed_out');
          return {
            ok: false,
            needsVerification: true,
            error:
              'Your admin email is not verified yet. Open the verification link sent to your inbox (check Spam too), or resend it below.',
          };
        }

        if (!isBootstrappedAdmin && existingUserDoc?.role !== 'teacher') {
          let isInvitedStaff = false;
          if (user.emailVerified && user.email) {
            try {
              const staffSnap = await getDocs(
                query(
                  collection(db, 'staff_admins'),
                  where('email', '==', user.email.toLowerCase()),
                  where('status', '==', 'active'),
                  limit(1)
                )
              );
              isInvitedStaff = !staffSnap.empty;
            } catch {
              isInvitedStaff = false;
            }
          }
          await signOutUser();
          setAccount(null);
          setMode('signed_out');
          sharedLoginThrottle.recordFailure('admin', normalizedEmail);
          logSecurityEvent('auth.access_denied', { portal: 'admin' });
          return {
            ok: false,
            error: isInvitedStaff
              ? 'Your email is listed in Staff & Admins, but your user role is not linked yet. Ask the primary owner to remove and re-add you in Staff & Admins (while you already have an account).'
              : 'Access denied. Only authorized admin or instructor accounts can sign in here.',
          };
        }

        sharedLoginThrottle.recordSuccess('admin', normalizedEmail);
        logSecurityEvent('auth.login_success', { portal: 'admin', role: 'teacher' });
        const teacherAccount: UserAccount = stripUndefined({
          ...(existingUserDoc || {}),
          uid: user.uid,
          email: existingUserDoc?.email || user.email || '',
          displayName: existingUserDoc?.displayName || user.displayName || 'SMIT Admin',
          photoUrl: existingUserDoc?.photoUrl || user.photoURL || TEACHER_AVATAR_IMAGE,
          role: 'teacher',
          profileCompleted: true,
          updatedAt: new Date().toISOString(),
        });
        if (!existingUserDoc && isBootstrappedAdmin) {
          void setDoc(doc(db, 'users', user.uid), teacherAccount).catch(() => {
            // non-blocking
          });
        }
        setFirebaseUser(user);
        setAccount(teacherAccount);
        setMode('firebase');
        pushToast('Welcome to the Admin Portal');
        return { ok: true };
      } catch (err) {
        const status = sharedLoginThrottle.recordFailure('admin', normalizedEmail);
        logSecurityEvent('auth.login_failed', { portal: 'admin', failures: status.failures });
        if (status.locked) {
          return {
            ok: false,
            error: `Too many failed attempts. Please wait ${status.retryAfterSec} seconds and try again.`,
          };
        }
        return { ok: false, error: getAuthErrorMessage(err) };
      } finally {
        manualAuthFlowRef.current = false;
        setAuthReady(true);
      }
    },
    [pushToast]
  );

  const loginAdminWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    manualAuthFlowRef.current = true;
    try {
      const cred = await signInWithGoogle();
      const user = cred.user;
      const isBootstrappedAdmin =
        isBootstrappedAdminEmail(user.email) && user.emailVerified;

      let existingUserDoc: UserAccount | null = null;
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          existingUserDoc = snap.data() as UserAccount;
        }
      } catch {
        existingUserDoc = null;
      }

      if (!isBootstrappedAdmin && existingUserDoc?.role !== 'teacher') {
        let isInvitedStaff = false;
        if (user.emailVerified && user.email) {
          try {
            const staffSnap = await getDocs(
              query(
                collection(db, 'staff_admins'),
                where('email', '==', user.email.toLowerCase()),
                where('status', '==', 'active'),
                limit(1)
              )
            );
            isInvitedStaff = !staffSnap.empty;
          } catch {
            isInvitedStaff = false;
          }
        }
        await signOutUser();
        setAccount(null);
        setMode('signed_out');
        return {
          ok: false,
          error: isInvitedStaff
            ? 'Your email is listed in Staff & Admins, but your user role is not linked yet. Ask the primary owner to re-link your account in Staff & Admins.'
            : 'Access denied. Only authorized admin or instructor accounts can sign in here.',
        };
      }

      const teacherAccount: UserAccount = stripUndefined({
        ...(existingUserDoc || {}),
        uid: user.uid,
        email: existingUserDoc?.email || user.email || '',
        displayName: existingUserDoc?.displayName || user.displayName || 'SMIT Admin',
        photoUrl: existingUserDoc?.photoUrl || user.photoURL || TEACHER_AVATAR_IMAGE,
        role: 'teacher',
        profileCompleted: true,
        updatedAt: new Date().toISOString(),
      });
      if (!existingUserDoc && isBootstrappedAdmin) {
        void setDoc(doc(db, 'users', user.uid), teacherAccount).catch(() => {
          // non-blocking
        });
      }
      setFirebaseUser(user);
      setAccount(teacherAccount);
      setMode('firebase');
      pushToast('Welcome to the Admin Portal');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: getAuthErrorMessage(err) };
    } finally {
      manualAuthFlowRef.current = false;
      setAuthReady(true);
    }
  }, [pushToast]);

  const resendAdminVerificationEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; alreadyVerified?: boolean }> => {
      try {
        const res = await resendVerificationForCredentials(email, password);
        if (res.alreadyVerified) {
          pushToast('Your email is already verified. Try signing in again.');
        } else {
          pushToast('Verification email sent. Check your inbox and Spam folder.');
        }
        return { ok: true, alreadyVerified: res.alreadyVerified };
      } catch (err) {
        return { ok: false, error: getAuthErrorMessage(err) };
      }
    },
    [pushToast]
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        await sendPasswordReset(email);
        pushToast('Password reset email sent');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getAuthErrorMessage(err) };
      }
    },
    [pushToast]
  );

  const changeStudentPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const strength = validatePasswordStrength(newPassword);
      if (!strength.valid) {
        return {
          ok: false,
          error: strength.errors[0] || 'New password must be 8+ characters with uppercase, lowercase, and a number.',
        };
      }
      if (mode !== 'firebase') {
        pushToast('Password updated (preview mode).');
        return { ok: true };
      }
      try {
        await changeCurrentUserPassword(currentPassword, newPassword);
        logSecurityEvent('auth.password_changed', { role: account?.role || 'student' });
        pushToast('Password updated successfully.');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getAuthErrorMessage(err) };
      }
    },
    [account?.role, mode, pushToast]
  );

  const enterPreview = useCallback(
    (role: UserRole) => {
      if (role === 'teacher') {
        setAccount({
          uid: 'preview_teacher',
          email: 'tatheer@smit.edu',
          displayName: 'Sir Tatheer',
          photoUrl: TEACHER_AVATAR_IMAGE,
          role: 'teacher',
          profileCompleted: true,
        });
      } else {
        const stu = previewStore.students.find((s) => s.id === previewStudentId) || previewStore.students[0];
        setAccount({
          uid: stu?.id || 'preview_student',
          email: stu?.email || 'student@students.smit.edu',
          displayName: stu?.fullName || 'Student Preview',
          photoUrl: stu?.avatarUrl || '',
          role: 'student',
          profileCompleted: stu?.profileCompleted ?? true,
          studentDocId: stu?.id,
        });
      }
      setMode('preview');
    },
    [previewStore.students, previewStudentId]
  );

  const switchPreviewStudent = useCallback(
    (studentId: string) => {
      setPreviewStudentId(studentId);
      const stu = previewStore.students.find((s) => s.id === studentId);
      if (stu && mode === 'preview') {
        setAccount({
          uid: stu.id,
          email: stu.email,
          displayName: stu.fullName,
          photoUrl: stu.avatarUrl || '',
          role: 'student',
          profileCompleted: stu.profileCompleted,
          studentDocId: stu.id,
        });
      }
    },
    [mode, previewStore.students]
  );

  const logout = useCallback(async () => {
    const wasFirebase = mode === 'firebase';
    setAccount(null);
    setMode('signed_out');
    saveCachedSession(null);
    saveCachedCampusData(null);
    pushToast('Signed out of SMIT Edu', 'info');
    if (wasFirebase) {
      await signOutUser();
    }
  }, [mode, pushToast]);

  // Active data slices
  const batches = mode === 'firebase' ? fbBatches : previewStore.batches;
  const students = mode === 'firebase' ? fbStudents : previewStore.students;
  const assignments = mode === 'firebase' ? fbAssignments : previewStore.assignments;
  const rawSubmissions = mode === 'firebase' ? fbSubmissions : previewStore.submissions;
  const submissions = useMemo(
    () => deduplicateSubmissionsByStudentAndAssignment(rawSubmissions),
    [rawSubmissions]
  );
  const announcements = mode === 'firebase' ? fbAnnouncements : previewStore.announcements;
  const forms = mode === 'firebase' ? fbForms : previewStore.forms;
  const formResponses = mode === 'firebase' ? fbFormResponses : previewStore.formResponses;
  const sessions = mode === 'firebase' ? fbSessions : previewStore.sessions;
  const notifications = useMemo(() => {
    const raw = mode === 'firebase' ? fbNotifications : previewStore.notifications;
    return [...raw].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [mode, fbNotifications, previewStore.notifications]);
  const staffAdmins = useMemo(() => {
    const raw = mode === 'firebase' ? fbStaffAdmins : previewStore.staffAdmins;
    const visible = filterVisibleStaffAdmins(raw);
    return [...visible].sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [mode, fbStaffAdmins, previewStore.staffAdmins]);
  const settings = mode === 'firebase' ? fbSettings : previewStore.settings;

  const activeClass = useMemo(() => {
    if (!activeClassId || activeClassId === 'all') return null;
    return batches.find((b) => b.id === activeClassId) || null;
  }, [activeClassId, batches]);

  useEffect(() => {
    if (activeClassId !== 'all' && batches.length > 0 && !batches.some((b) => b.id === activeClassId)) {
      setActiveClassId('all');
    }
  }, [activeClassId, batches, setActiveClassId]);

  const currentStudentProfile = useMemo(() => {
    if (!account || account.role !== 'student') return null;
    if (mode === 'preview') {
      return students.find((s) => s.id === (account.studentDocId || previewStudentId)) || students[0] || null;
    }
    const normalizedEmail = (account.email || '').trim().toLowerCase();
    return (
      students.find(
        (s) =>
          (account.studentDocId && s.id === account.studentDocId) ||
          s.uid === account.uid ||
          (normalizedEmail && s.email.trim().toLowerCase() === normalizedEmail)
      ) || null
    );
  }, [account, mode, previewStudentId, students]);

  const firePushBanner = useCallback(
    (notif: NotificationItem) => {
      seenNotifIdsRef.current.add(notif.id);
      setPushAlerts((prev) => [notif, ...prev.filter((p) => p.id !== notif.id)].slice(0, 3));
      window.setTimeout(() => {
        setPushAlerts((prev) => prev.filter((p) => p.id !== notif.id));
      }, 9000);

      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        try {
          const nativeNotif = new window.Notification(notif.title, {
            body: notif.message,
            tag: notif.id,
          });
          nativeNotif.onclick = () => {
            window.focus();
            notifClickHandlerRef.current?.(notif);
            nativeNotif.close();
          };
        } catch {
          // Ignore environments blocking constructor Notifications
        }
      }
    },
    []
  );

  // Trigger real-time push alerts for brand-new unread notifications arriving for the signed-in user
  useEffect(() => {
    if (mode === 'signed_out' || !account) {
      baselineKeyRef.current = '';
      seenNotifIdsRef.current.clear();
      setPushAlerts([]);
      return;
    }

    const sessionKey = `${mode}:${account.uid}:${account.role}`;
    const relevant = notifications.filter((n) =>
      isNotificationVisibleForAccount(n, {
        role: account.role,
        uid: account.uid,
        studentProfile: currentStudentProfile,
        assignments,
        forms,
        announcements,
        sessions,
      })
    );

    if (baselineKeyRef.current !== sessionKey) {
      baselineKeyRef.current = sessionKey;
      seenNotifIdsRef.current = new Set(relevant.map((n) => n.id));
      return;
    }

    const freshUnread = relevant.filter((n) => !n.read && !seenNotifIdsRef.current.has(n.id));
    for (const item of freshUnread) {
      firePushBanner(item);
    }
    for (const item of relevant) {
      seenNotifIdsRef.current.add(item.id);
    }
  }, [account, announcements, assignments, currentStudentProfile, firePushBanner, forms, mode, notifications, sessions]);

  // Helper to emit a notification
  const emitNotification = useCallback(
    async (payload: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>) => {
      const notif: NotificationItem = stripUndefined({
        ...payload,
        ...(account?.uid && account.role !== 'teacher' ? { actorUid: account.uid } : {}),
        id: makeId('notif'),
        read: false,
        createdAt: new Date().toISOString(),
      });
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'notifications', notif.id), notif);
        } catch (err) {
          console.error('Notification write failed:', err);
        }
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          notifications: [notif, ...prev.notifications],
        }));
      }
    },
    [account?.role, account?.uid, mode]
  );

  // Seed sample campus data into Firestore
  const seedSampleData = useCallback(async () => {
    if (mode !== 'firebase') {
      setPreviewStore(defaultPreviewState());
      pushToast('Preview campus data restored.');
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const b of INITIAL_BATCHES) batch.set(doc(db, 'batches', b.id), stripUndefined(b));
      for (const s of INITIAL_STUDENTS) batch.set(doc(db, 'students', s.id), stripUndefined(s));
      for (const a of INITIAL_ASSIGNMENTS) batch.set(doc(db, 'assignments', a.id), stripUndefined(a));
      for (const sub of INITIAL_SUBMISSIONS) batch.set(doc(db, 'submissions', sub.id), stripUndefined(sub));
      for (const ann of INITIAL_ANNOUNCEMENTS) batch.set(doc(db, 'announcements', ann.id), stripUndefined(ann));
      for (const f of INITIAL_FORMS) batch.set(doc(db, 'forms', f.id), stripUndefined(f));
      for (const r of INITIAL_FORM_RESPONSES) batch.set(doc(db, 'form_responses', r.id), stripUndefined(r));
      for (const sess of INITIAL_SESSIONS) batch.set(doc(db, 'sessions', sess.id), stripUndefined(sess));
      for (const n of INITIAL_NOTIFICATIONS) batch.set(doc(db, 'notifications', n.id), stripUndefined(n));
      batch.set(doc(db, 'settings', 'campus'), stripUndefined({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() }));
      await batch.commit();
      pushToast('Sample SMIT Edu campus data loaded into Firestore.');
    } catch (err) {
      pushToast('Could not seed sample data. Ensure you are signed in as verified teacher.', 'error');
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [mode, pushToast]);

  const resetPreviewData = useCallback(() => {
    setPreviewStore(defaultPreviewState());
    pushToast('Demo dataset reset to defaults.', 'info');
  }, [pushToast]);

  const completeStudentOnboarding = useCallback(
    async (updates: Partial<StudentProfile>) => {
      if (!account) return;
      const docId = currentStudentProfile?.id || `stu_${account.uid.slice(0, 18)}`;
      const fullProfile: StudentProfile = {
        id: docId,
        uid: currentStudentProfile?.uid || account.uid,
        studentId: updates.studentId || currentStudentProfile?.studentId || '',
        fullName: updates.fullName || account.displayName,
        fatherName: updates.fatherName ?? currentStudentProfile?.fatherName ?? '',
        email: currentStudentProfile?.email || updates.email || account.email,
        whatsapp: updates.whatsapp ?? currentStudentProfile?.whatsapp ?? '',
        session: updates.session ?? currentStudentProfile?.session ?? '',
        course: updates.course || currentStudentProfile?.course || 'Web & Mobile App Development',
        batchId: updates.batchId || currentStudentProfile?.batchId || batches[0]?.id || 'batch_wma_12',
        batchName: updates.batchName || currentStudentProfile?.batchName || batches[0]?.name || 'Batch 5',
        batchNumber: updates.batchNumber || currentStudentProfile?.batchNumber || '5',
        gender: updates.gender ?? currentStudentProfile?.gender ?? '',
        city: updates.city ?? currentStudentProfile?.city ?? '',
        address: updates.address ?? currentStudentProfile?.address ?? '',
        bio: updates.bio ?? currentStudentProfile?.bio ?? '',
        avatarUrl: updates.avatarUrl ?? currentStudentProfile?.avatarUrl ?? account.photoUrl ?? '',
        status: currentStudentProfile?.status || 'active',
        profileCompleted: true,
        enrolledAt: currentStudentProfile?.enrolledAt || new Date().toISOString(),
      };

      const cleanProfile = stripUndefined(fullProfile);
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'students', docId), cleanProfile);
          await updateDoc(
            doc(db, 'users', account.uid),
            stripUndefined({
              displayName: cleanProfile.fullName,
              photoUrl: cleanProfile.avatarUrl,
              profileCompleted: true,
              studentDocId: docId,
              updatedAt: new Date().toISOString(),
            })
          );
          setFbStudents((prev) => {
            const exists = prev.some((s) => s.id === docId);
            return exists
              ? prev.map((s) => (s.id === docId ? cleanProfile : s))
              : [cleanProfile, ...prev];
          });
        } catch (err) {
          pushToast('Could not save student profile. Please check your details and try again.', 'error');
          handleFirestoreError(err, OperationType.WRITE, `students/${docId}`);
        }
      } else {
        setPreviewStore((prev) => {
          const exists = prev.students.some((s) => s.id === docId);
          return {
            ...prev,
            students: exists
              ? prev.students.map((s) => (s.id === docId ? cleanProfile : s))
              : [cleanProfile, ...prev.students],
          };
        });
      }
      setAccount((prev) =>
        prev
          ? {
              ...prev,
              displayName: cleanProfile.fullName,
              photoUrl: cleanProfile.avatarUrl,
              profileCompleted: true,
              studentDocId: docId,
            }
          : null
      );
      pushToast('Student profile saved successfully.');
    },
    [account, batches, currentStudentProfile, mode, pushToast]
  );

  const provisionStudentAccount = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      session: string;
      batchName: string;
      studentId: string;
      whatsapp: string;
      avatarUrl?: string;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      const cleanName = payload.fullName.trim().slice(0, 115);
      const cleanSession = payload.session.trim().slice(0, 75);
      const cleanBatchName = payload.batchName.trim().slice(0, 95);
      const cleanRoll = payload.studentId.trim().toUpperCase().slice(0, 38);
      const cleanPhone = payload.whatsapp.trim().slice(0, 30);
      const cleanAvatar = (payload.avatarUrl || '').trim();

      if (!cleanName || !normalizedEmail || !normalizedEmail.includes('@')) {
        return { ok: false, error: 'Valid student name and email address are required.' };
      }
      if (!cleanBatchName) {
        return { ok: false, error: 'Please enter the student batch.' };
      }
      const strength = validatePasswordStrength(payload.password);
      if (!strength.valid) {
        return {
          ok: false,
          error: strength.errors[0] || 'Password must be 8+ characters with uppercase, lowercase, and a number.',
        };
      }

      const matchedBatch = batches.find(
        (b) => b.name.trim().toLowerCase() === cleanBatchName.toLowerCase()
      );
      const derivedBatchSlug = cleanBatchName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const resolvedBatchId = matchedBatch?.id || `batch_${derivedBatchSlug || 'custom'}`;
      const resolvedBatchNumber =
        cleanBatchName.match(/\d+/)?.[0] || matchedBatch?.code.match(/\d+/)?.[0] || '';
      const resolvedCourse = matchedBatch?.course || 'Web & Mobile App Development';

      const studentDocId = makeId('stu');
      const nowIso = new Date().toISOString();

      if (mode !== 'firebase') {
        const studentRecord: StudentProfile = stripUndefined({
          id: studentDocId,
          uid: studentDocId,
          studentId: cleanRoll,
          fullName: cleanName,
          email: normalizedEmail,
          whatsapp: cleanPhone,
          session: cleanSession,
          course: resolvedCourse,
          batchId: resolvedBatchId,
          batchName: cleanBatchName,
          batchNumber: resolvedBatchNumber,
          avatarUrl: cleanAvatar,
          status: 'active',
          profileCompleted: true,
          enrolledAt: nowIso,
        });
        setPreviewStore((prev) => ({
          ...prev,
          students: [studentRecord, ...prev.students],
        }));
        pushToast(`Student account created for ${cleanName}.`);
        return { ok: true };
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const msg = 'Creating a new student login account requires an internet connection.';
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }

      try {
        const createdAuth = await createStudentAuthUser(cleanName, normalizedEmail, payload.password);
        const studentRecord: StudentProfile = stripUndefined({
          id: studentDocId,
          uid: createdAuth.uid,
          studentId: cleanRoll,
          fullName: cleanName,
          email: normalizedEmail,
          whatsapp: cleanPhone,
          session: cleanSession,
          course: resolvedCourse,
          batchId: resolvedBatchId,
          batchName: cleanBatchName,
          batchNumber: resolvedBatchNumber,
          avatarUrl: cleanAvatar,
          status: 'active',
          profileCompleted: true,
          enrolledAt: nowIso,
        });

        await Promise.all([
          setDoc(
            doc(db, 'users', createdAuth.uid),
            stripUndefined({
              uid: createdAuth.uid,
              email: normalizedEmail,
              displayName: cleanName,
              ...(cleanAvatar ? { photoUrl: cleanAvatar } : {}),
              role: 'student' as const,
              profileCompleted: true,
              studentDocId,
              updatedAt: nowIso,
            })
          ),
          setDoc(doc(db, 'students', studentDocId), studentRecord),
        ]);

        setFbStudents((prev) => [studentRecord, ...prev.filter((s) => s.id !== studentDocId)]);
        logSecurityEvent('admin.student_created', { role: account?.role || 'teacher' });
        pushToast(`Student account created for ${cleanName}. They can now sign in.`);
        return { ok: true };
      } catch (err) {
        const msg = getAuthErrorMessage(err);
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [account?.role, batches, mode, pushToast]
  );

  const saveStudent = useCallback(
    async (student: StudentProfile, isNew: boolean) => {
      const cleanStudent = stripUndefined({ ...student, profileCompleted: true });
      if (mode === 'firebase') {
        let previous: StudentProfile[] = [];
        setFbStudents((prev) => {
          previous = prev;
          return isNew
            ? [cleanStudent, ...prev]
            : prev.map((s) => (s.id === cleanStudent.id ? cleanStudent : s));
        });
        pushToast(isNew ? `Enrolled ${cleanStudent.fullName}.` : `Updated ${cleanStudent.fullName}.`);
        await commitFirestoreMutation(
          setDoc(doc(db, 'students', cleanStudent.id), cleanStudent),
          () => setFbStudents(previous),
          isNew ? OperationType.CREATE : OperationType.UPDATE,
          `students/${cleanStudent.id}`,
          'Failed to save student record.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          students: isNew
            ? [cleanStudent, ...prev.students]
            : prev.students.map((s) => (s.id === cleanStudent.id ? cleanStudent : s)),
        }));
        pushToast(isNew ? `Enrolled ${cleanStudent.fullName}.` : `Updated ${cleanStudent.fullName}.`);
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const importStudentsBatch = useCallback(
    async (list: StudentProfile[]) => {
      if (list.length === 0) return;
      const existingEmails = new Set(
        latestDataRef.current.students.map((s) => s.email.trim().toLowerCase())
      );
      const existingRolls = new Set(
        latestDataRef.current.students.map((s) => s.studentId.trim().toLowerCase())
      );
      const uniqueList: StudentProfile[] = [];
      for (const item of list) {
        const cleanItem = stripUndefined({ ...item, profileCompleted: true });
        const emailKey = cleanItem.email.trim().toLowerCase();
        const rollKey = cleanItem.studentId.trim().toLowerCase();
        if (existingEmails.has(emailKey) || (rollKey && existingRolls.has(rollKey))) {
          continue;
        }
        existingEmails.add(emailKey);
        if (rollKey) existingRolls.add(rollKey);
        uniqueList.push(cleanItem);
      }

      if (uniqueList.length === 0) {
        pushToast('All rows in that CSV match existing student records (no duplicates added).', 'info');
        return;
      }

      const skipped = list.length - uniqueList.length;
      const successMsg =
        skipped > 0
          ? `Imported ${uniqueList.length} student records (${skipped} duplicate${skipped === 1 ? '' : 's'} skipped).`
          : `Imported ${uniqueList.length} student records.`;

      if (mode === 'firebase') {
        let previous: StudentProfile[] = [];
        setFbStudents((prev) => {
          previous = prev;
          return [...uniqueList, ...prev];
        });
        pushToast(successMsg);
        const batch = writeBatch(db);
        for (const s of uniqueList) batch.set(doc(db, 'students', s.id), s);
        await commitFirestoreMutation(
          batch.commit(),
          () => setFbStudents(previous),
          OperationType.WRITE,
          'students_batch_import',
          'Batch import failed.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          students: [...uniqueList, ...prev.students],
        }));
        pushToast(successMsg);
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const deleteStudent = useCallback(
    async (id: string): Promise<boolean> => {
      const target = latestDataRef.current.students.find((s) => s.id === id);
      const ok = await requestConfirm({
        title: 'Delete Student Record?',
        message: `Are you sure you want to permanently remove "${target?.fullName || 'this student'}" from the directory? This action cannot be undone.`,
        confirmLabel: 'Yes, Delete Student',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: StudentProfile[] = [];
        setFbStudents((prev) => {
          previous = prev;
          return prev.filter((s) => s.id !== id);
        });
        pushToast('Student record removed.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'students', id)),
          () => setFbStudents(previous),
          OperationType.DELETE,
          `students/${id}`,
          'Could not remove student.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          students: prev.students.filter((s) => s.id !== id),
        }));
        pushToast('Student record removed.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const bulkUpdateStudents = useCallback(
    async (ids: string[], patch: Partial<StudentProfile>) => {
      if (ids.length === 0) return;
      const cleanPatch = stripUndefined(patch);
      const idSet = new Set(ids);
      if (mode === 'firebase') {
        let previous: StudentProfile[] = [];
        setFbStudents((prev) => {
          previous = prev;
          return prev.map((s) => (idSet.has(s.id) ? { ...s, ...cleanPatch } : s));
        });
        pushToast(`Updated ${ids.length} student record${ids.length === 1 ? '' : 's'}.`);
        const batch = writeBatch(db);
        for (const id of ids) {
          batch.update(doc(db, 'students', id), cleanPatch);
        }
        await commitFirestoreMutation(
          batch.commit(),
          () => setFbStudents(previous),
          OperationType.UPDATE,
          'students_bulk_update',
          'Bulk student update failed.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          students: prev.students.map((s) => (idSet.has(s.id) ? { ...s, ...cleanPatch } : s)),
        }));
        pushToast(`Updated ${ids.length} student record${ids.length === 1 ? '' : 's'}.`);
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const bulkDeleteStudents = useCallback(
    async (ids: string[]): Promise<boolean> => {
      if (ids.length === 0) return false;
      const ok = await requestConfirm({
        title: `Delete ${ids.length} Student${ids.length === 1 ? '' : 's'}?`,
        message: `Are you sure you want to permanently remove ${ids.length} selected student record${ids.length === 1 ? '' : 's'}? This cannot be undone.`,
        confirmLabel: `Yes, Delete ${ids.length}`,
        tone: 'danger',
      });
      if (!ok) return false;

      const idSet = new Set(ids);
      if (mode === 'firebase') {
        let previous: StudentProfile[] = [];
        setFbStudents((prev) => {
          previous = prev;
          return prev.filter((s) => !idSet.has(s.id));
        });
        pushToast(`Removed ${ids.length} student record${ids.length === 1 ? '' : 's'}.`, 'info');
        const batch = writeBatch(db);
        for (const id of ids) {
          batch.delete(doc(db, 'students', id));
        }
        return commitFirestoreMutation(
          batch.commit(),
          () => setFbStudents(previous),
          OperationType.DELETE,
          'students_bulk_delete',
          'Could not remove selected students.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          students: prev.students.filter((s) => !idSet.has(s.id)),
        }));
        pushToast(`Removed ${ids.length} student record${ids.length === 1 ? '' : 's'}.`, 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const saveBatch = useCallback(
    async (batchItem: Batch) => {
      const cleanBatch = stripUndefined(batchItem);
      if (mode === 'firebase') {
        let previous: Batch[] = [];
        setFbBatches((prev) => {
          previous = prev;
          const exists = prev.some((b) => b.id === cleanBatch.id);
          return exists
            ? prev.map((b) => (b.id === cleanBatch.id ? cleanBatch : b))
            : [...prev, cleanBatch];
        });
        pushToast(`Saved class "${cleanBatch.name}".`);
        await commitFirestoreMutation(
          setDoc(doc(db, 'batches', cleanBatch.id), cleanBatch),
          () => setFbBatches(previous),
          OperationType.WRITE,
          `batches/${cleanBatch.id}`,
          'Could not save class. Please verify permissions.'
        );
      } else {
        setPreviewStore((prev) => {
          const exists = prev.batches.some((b) => b.id === cleanBatch.id);
          return {
            ...prev,
            batches: exists
              ? prev.batches.map((b) => (b.id === cleanBatch.id ? cleanBatch : b))
              : [...prev.batches, cleanBatch],
          };
        });
        pushToast(`Saved class "${cleanBatch.name}".`);
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const deleteBatch = useCallback(
    async (id: string, opts?: { skipConfirm?: boolean }): Promise<boolean> => {
      if (!opts?.skipConfirm) {
        const target = latestDataRef.current.batches.find((b) => b.id === id);
        const ok = await requestConfirm({
          title: 'Delete Class?',
          message: `Are you sure you want to delete "${target?.name || 'this class'}"? Enrolled student records and submissions remain safely stored.`,
          confirmLabel: 'Yes, Delete Class',
          tone: 'danger',
        });
        if (!ok) return false;
      }

      if (mode === 'firebase') {
        let previous: Batch[] = [];
        setFbBatches((prev) => {
          previous = prev;
          return prev.filter((b) => b.id !== id);
        });
        if (activeClassId === id) setActiveClassId('all');
        pushToast('Class deleted.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'batches', id)),
          () => setFbBatches(previous),
          OperationType.DELETE,
          `batches/${id}`,
          'Could not delete class.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          batches: prev.batches.filter((b) => b.id !== id),
        }));
        if (activeClassId === id) setActiveClassId('all');
        pushToast('Class deleted.', 'info');
        return true;
      }
    },
    [activeClassId, commitFirestoreMutation, mode, pushToast, requestConfirm, setActiveClassId]
  );

  const saveAssignment = useCallback(
    async (assignment: Assignment, notify = false) => {
      const cleanAssignment = stripUndefined(assignment);
      if (mode === 'firebase') {
        let previous: Assignment[] = [];
        setFbAssignments((prev) => {
          previous = prev;
          const exists = prev.some((a) => a.id === cleanAssignment.id);
          return exists
            ? prev.map((a) => (a.id === cleanAssignment.id ? cleanAssignment : a))
            : [cleanAssignment, ...prev];
        });
        pushToast(
          cleanAssignment.status === 'draft'
            ? 'Assignment saved as draft.'
            : cleanAssignment.status === 'archived'
            ? 'Assignment moved to history.'
            : `Published "${cleanAssignment.title}".`
        );
        await commitFirestoreMutation(
          setDoc(doc(db, 'assignments', cleanAssignment.id), cleanAssignment),
          () => setFbAssignments(previous),
          OperationType.WRITE,
          `assignments/${cleanAssignment.id}`,
          'Could not publish assignment. Please verify admin permissions.'
        );
      } else {
        setPreviewStore((prev) => {
          const exists = prev.assignments.some((a) => a.id === cleanAssignment.id);
          return {
            ...prev,
            assignments: exists
              ? prev.assignments.map((a) => (a.id === cleanAssignment.id ? cleanAssignment : a))
              : [cleanAssignment, ...prev.assignments],
          };
        });
        pushToast(
          cleanAssignment.status === 'draft'
            ? 'Assignment saved as draft.'
            : cleanAssignment.status === 'archived'
            ? 'Assignment moved to history.'
            : `Published "${cleanAssignment.title}".`
        );
      }
      if (notify && cleanAssignment.status === 'published') {
        void emitNotification({
          title: `New assignment: ${cleanAssignment.title}`,
          message: `Published for ${cleanAssignment.batchName}. Deadline: ${new Date(cleanAssignment.deadlineAt).toLocaleDateString()}.`,
          type: 'assignment',
          recipientRole: 'all',
          targetId: cleanAssignment.id,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, mode, pushToast]
  );

  const updateAssignmentSchedule = useCallback(
    async (
      assignmentId: string,
      updates: { startAt: string; deadlineAt: string; presentationAt?: string }
    ) => {
      const target = latestDataRef.current.assignments.find((a) => a.id === assignmentId);
      const patched = stripUndefined<Partial<Assignment>>({
        startAt: updates.startAt,
        deadlineAt: updates.deadlineAt,
        presentationAt: updates.presentationAt || undefined,
      });
      if (mode === 'firebase') {
        let previous: Assignment[] = [];
        setFbAssignments((prev) => {
          previous = prev;
          return prev.map((a) => (a.id === assignmentId ? { ...a, ...patched } : a));
        });
        pushToast(
          target
            ? `Updated dates & deadline for "${target.title}".`
            : 'Assignment schedule updated.'
        );
        await commitFirestoreMutation(
          updateDoc(doc(db, 'assignments', assignmentId), patched),
          () => setFbAssignments(previous),
          OperationType.UPDATE,
          `assignments/${assignmentId}`,
          'Failed to update assignment schedule.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          assignments: prev.assignments.map((a) =>
            a.id === assignmentId ? { ...a, ...patched } : a
          ),
        }));
        pushToast(
          target
            ? `Updated dates & deadline for "${target.title}".`
            : 'Assignment schedule updated.'
        );
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const deleteAssignment = useCallback(
    async (id: string): Promise<boolean> => {
      const target = latestDataRef.current.assignments.find((a) => a.id === id);
      const ok = await requestConfirm({
        title: 'Delete Assignment?',
        message: `Are you sure you want to delete "${target?.title || 'this assignment'}"? Students will no longer see it in their portal.`,
        confirmLabel: 'Yes, Delete Assignment',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: Assignment[] = [];
        setFbAssignments((prev) => {
          previous = prev;
          return prev.filter((a) => a.id !== id);
        });
        pushToast('Assignment deleted.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'assignments', id)),
          () => setFbAssignments(previous),
          OperationType.DELETE,
          `assignments/${id}`,
          'Could not delete assignment.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          assignments: prev.assignments.filter((a) => a.id !== id),
        }));
        pushToast('Assignment deleted.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const submitAssignment = useCallback(
    async (submission: Submission) => {
      const cleanSubmission = stripUndefined({
        ...submission,
        ...(mode === 'firebase' && firebaseUser?.uid && !submission.studentUid
          ? { studentUid: firebaseUser.uid }
          : {}),
      });
      if (mode === 'firebase') {
        let previous: Submission[] = [];
        setFbSubmissions((prev) => {
          previous = prev;
          const filtered = prev.filter(
            (s) =>
              s.id !== cleanSubmission.id &&
              !(s.assignmentId === cleanSubmission.assignmentId && s.studentId === cleanSubmission.studentId)
          );
          return [cleanSubmission, ...filtered];
        });
        pushToast(
          cleanSubmission.version > 1
            ? `Resubmitted version ${cleanSubmission.version}.`
            : 'Project submitted successfully.'
        );
        await commitFirestoreMutation(
          setDoc(doc(db, 'submissions', cleanSubmission.id), cleanSubmission),
          () => setFbSubmissions(previous),
          OperationType.WRITE,
          `submissions/${cleanSubmission.id}`,
          'Submission could not be saved. Please verify your email and try again.'
        );
      } else {
        setPreviewStore((prev) => {
          const filtered = prev.submissions.filter(
            (s) =>
              s.id !== cleanSubmission.id &&
              !(s.assignmentId === cleanSubmission.assignmentId && s.studentId === cleanSubmission.studentId)
          );
          return {
            ...prev,
            submissions: [cleanSubmission, ...filtered],
          };
        });
        pushToast(
          cleanSubmission.version > 1
            ? `Resubmitted version ${cleanSubmission.version}.`
            : 'Project submitted successfully.'
        );
      }
      if (mode !== 'firebase' || Boolean(firebaseUser)) {
        void emitNotification({
          title: cleanSubmission.version > 1 ? 'Resubmission received' : 'New project submission',
          message: `${cleanSubmission.studentName} submitted "${cleanSubmission.projectTitle}" (v${cleanSubmission.version}).`,
          type: 'submission',
          recipientRole: 'teacher',
          targetId: cleanSubmission.assignmentId,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, firebaseUser, mode, pushToast]
  );

  const unsubmitAssignment = useCallback(
    async (submissionId: string): Promise<boolean> => {
      const target = latestDataRef.current.submissions.find((s) => s.id === submissionId);
      const ok = await requestConfirm({
        title: 'Unsubmit Assignment?',
        message: `Are you sure you want to withdraw your submission "${target?.projectTitle || 'Assignment'}"? This will remove your project from the teacher portal and let you edit and re-submit.`,
        confirmLabel: 'Yes, Unsubmit',
        tone: 'warning',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: Submission[] = [];
        setFbSubmissions((prev) => {
          previous = prev;
          return prev.filter((s) => s.id !== submissionId);
        });
        pushToast('Submission withdrawn. You can now edit and re-submit.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'submissions', submissionId)),
          () => setFbSubmissions(previous),
          OperationType.DELETE,
          `submissions/${submissionId}`,
          'Could not withdraw submission.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          submissions: prev.submissions.filter((s) => s.id !== submissionId),
        }));
        pushToast('Submission withdrawn. You can now edit and re-submit.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const toggleSubmissionCheck = useCallback(
    async (submissionId: string, checked: boolean) => {
      const patched = stripUndefined<Partial<Submission>>({
        checked,
        checkedAt: checked ? new Date().toISOString() : '',
        checkedBy: checked ? account?.displayName || 'Sir Tatheer' : '',
      });
      if (mode === 'firebase') {
        let previous: Submission[] = [];
        setFbSubmissions((prev) => {
          previous = prev;
          return prev.map((s) => (s.id === submissionId ? { ...s, ...patched } : s));
        });
        pushToast(checked ? 'Moved to Checked.' : 'Moved back to Submitted.');
        await commitFirestoreMutation(
          updateDoc(doc(db, 'submissions', submissionId), patched),
          () => setFbSubmissions(previous),
          OperationType.UPDATE,
          `submissions/${submissionId}`,
          'Could not update check status.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          submissions: prev.submissions.map((s) =>
            s.id === submissionId ? { ...s, ...patched } : s
          ),
        }));
        pushToast(checked ? 'Moved to Checked.' : 'Moved back to Submitted.');
      }
    },
    [account?.displayName, commitFirestoreMutation, mode, pushToast]
  );

  const evaluateSubmission = useCallback(
    async (
      submissionId: string,
      updates: Pick<Submission, 'evaluationStatus' | 'marks' | 'rubricScores' | 'feedback' | 'evaluatedBy'>
    ) => {
      const target = latestDataRef.current.submissions.find((s) => s.id === submissionId);
      const patched = stripUndefined<Partial<Submission>>({
        ...updates,
        evaluatedAt: new Date().toISOString(),
      });
      if (mode === 'firebase') {
        let previous: Submission[] = [];
        setFbSubmissions((prev) => {
          previous = prev;
          return prev.map((s) => (s.id === submissionId ? { ...s, ...patched } : s));
        });
        pushToast('Evaluation saved and student notified.');
        await commitFirestoreMutation(
          updateDoc(doc(db, 'submissions', submissionId), patched),
          () => setFbSubmissions(previous),
          OperationType.UPDATE,
          `submissions/${submissionId}`,
          'Could not save evaluation.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          submissions: prev.submissions.map((s) => (s.id === submissionId ? { ...s, ...patched } : s)),
        }));
        pushToast('Evaluation saved and student notified.');
      }
      if (target) {
        const matchedStudent = latestDataRef.current.students.find((s) => s.id === target.studentId);
        const targetUid = target.studentUid || matchedStudent?.uid;
        const label =
          updates.evaluationStatus === 'approved'
            ? 'approved'
            : updates.evaluationStatus === 'revision_requested'
            ? 'needs revision'
            : 'reviewed';
        void emitNotification({
          title: `Submission ${label}${typeof updates.marks === 'number' ? ` — ${updates.marks} marks` : ''}`,
          message: `"${target.projectTitle}" was updated by ${updates.evaluatedBy || 'Instructor'}.`,
          type: updates.evaluationStatus === 'revision_requested' ? 'revision' : 'grade',
          recipientRole: 'student',
          recipientId: target.studentId,
          ...(targetUid ? { recipientUid: targetUid } : {}),
          targetId: target.assignmentId,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, mode, pushToast]
  );

  const saveAnnouncement = useCallback(
    async (announcement: Announcement, notify = false) => {
      const normalizedAnnouncement: Announcement = {
        ...announcement,
        attachments:
          announcement.attachments && announcement.attachments.length > 0
            ? announcement.attachments
            : undefined,
        links:
          announcement.links && announcement.links.length > 0
            ? announcement.links
            : undefined,
        imageUrl: announcement.imageUrl?.trim() ? announcement.imageUrl.trim() : undefined,
      };
      const cleanAnnouncement = stripUndefined(normalizedAnnouncement);
      if (mode === 'firebase') {
        let previous: Announcement[] = [];
        setFbAnnouncements((prev) => {
          previous = prev;
          const exists = prev.some((a) => a.id === cleanAnnouncement.id);
          return exists
            ? prev.map((a) => (a.id === cleanAnnouncement.id ? cleanAnnouncement : a))
            : [cleanAnnouncement, ...prev];
        });
        pushToast(cleanAnnouncement.status === 'published' ? 'Announcement published.' : 'Announcement saved.');
        await commitFirestoreMutation(
          setDoc(doc(db, 'announcements', cleanAnnouncement.id), cleanAnnouncement),
          () => setFbAnnouncements(previous),
          OperationType.WRITE,
          `announcements/${cleanAnnouncement.id}`,
          'Could not save announcement.'
        );
      } else {
        setPreviewStore((prev) => {
          const exists = prev.announcements.some((a) => a.id === cleanAnnouncement.id);
          return {
            ...prev,
            announcements: exists
              ? prev.announcements.map((a) => (a.id === cleanAnnouncement.id ? cleanAnnouncement : a))
              : [cleanAnnouncement, ...prev.announcements],
          };
        });
        pushToast(cleanAnnouncement.status === 'published' ? 'Announcement published.' : 'Announcement saved.');
      }
      if (notify && cleanAnnouncement.status === 'published') {
        void emitNotification({
          title: cleanAnnouncement.title,
          message: cleanAnnouncement.body.slice(0, 140),
          type: 'announcement',
          recipientRole: 'all',
          targetId: cleanAnnouncement.id,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, mode, pushToast]
  );

  const deleteAnnouncement = useCallback(
    async (id: string): Promise<boolean> => {
      const target = latestDataRef.current.announcements.find((a) => a.id === id);
      const ok = await requestConfirm({
        title: 'Delete Announcement?',
        message: `Are you sure you want to delete "${target?.title || 'this announcement'}"?`,
        confirmLabel: 'Yes, Delete',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: Announcement[] = [];
        setFbAnnouncements((prev) => {
          previous = prev;
          return prev.filter((a) => a.id !== id);
        });
        pushToast('Announcement removed.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'announcements', id)),
          () => setFbAnnouncements(previous),
          OperationType.DELETE,
          `announcements/${id}`,
          'Could not remove announcement.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          announcements: prev.announcements.filter((a) => a.id !== id),
        }));
        pushToast('Announcement removed.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const saveForm = useCallback(
    async (form: FormDefinition) => {
      const cleanForm = stripUndefined(form);
      if (mode === 'firebase') {
        let previous: FormDefinition[] = [];
        setFbForms((prev) => {
          previous = prev;
          const exists = prev.some((f) => f.id === cleanForm.id);
          return exists
            ? prev.map((f) => (f.id === cleanForm.id ? cleanForm : f))
            : [cleanForm, ...prev];
        });
        pushToast(cleanForm.status === 'published' ? 'Form published & share link ready.' : 'Form draft saved.');
        await commitFirestoreMutation(
          setDoc(doc(db, 'forms', cleanForm.id), cleanForm),
          () => setFbForms(previous),
          OperationType.WRITE,
          `forms/${cleanForm.id}`,
          'Could not publish form. Please verify permissions and image size.'
        );
      } else {
        setPreviewStore((prev) => {
          const exists = prev.forms.some((f) => f.id === cleanForm.id);
          return {
            ...prev,
            forms: exists ? prev.forms.map((f) => (f.id === cleanForm.id ? cleanForm : f)) : [cleanForm, ...prev.forms],
          };
        });
        pushToast(cleanForm.status === 'published' ? 'Form published & share link ready.' : 'Form draft saved.');
      }
      if (cleanForm.status === 'published') {
        void emitNotification({
          title: `Form published: ${cleanForm.title}`,
          message: `Open for ${cleanForm.batchName}. Tap to open and submit your response.`,
          type: 'form',
          recipientRole: 'all',
          targetId: cleanForm.id,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, mode, pushToast]
  );

  const deleteForm = useCallback(
    async (id: string): Promise<boolean> => {
      const target = latestDataRef.current.forms.find((f) => f.id === id);
      const ok = await requestConfirm({
        title: 'Delete Form?',
        message: `Are you sure you want to delete "${target?.title || 'this form'}"? Students will no longer be able to open or submit this form.`,
        confirmLabel: 'Yes, Delete Form',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: FormDefinition[] = [];
        setFbForms((prev) => {
          previous = prev;
          return prev.filter((f) => f.id !== id);
        });
        pushToast('Form deleted.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'forms', id)),
          () => setFbForms(previous),
          OperationType.DELETE,
          `forms/${id}`,
          'Could not delete form.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          forms: prev.forms.filter((f) => f.id !== id),
        }));
        pushToast('Form deleted.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const submitFormResponse = useCallback(
    async (response: FormResponse) => {
      const cleanResponse = stripUndefined(response);
      if (mode === 'firebase') {
        let previous: FormResponse[] = [];
        setFbFormResponses((prev) => {
          previous = prev;
          return [cleanResponse, ...prev];
        });
        pushToast('Form response recorded.');
        await commitFirestoreMutation(
          setDoc(doc(db, 'form_responses', cleanResponse.id), cleanResponse),
          () => setFbFormResponses(previous),
          OperationType.WRITE,
          `form_responses/${cleanResponse.id}`,
          'Could not submit form response.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          formResponses: [cleanResponse, ...prev.formResponses],
        }));
        pushToast('Form response recorded.');
      }
      if (mode !== 'firebase' || Boolean(firebaseUser)) {
        void emitNotification({
          title: 'New form response',
          message: `${cleanResponse.respondentName} submitted a response.`,
          type: 'form',
          recipientRole: 'teacher',
          targetId: cleanResponse.formId,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, firebaseUser, mode, pushToast]
  );

  const updateFormResponse = useCallback(
    async (id: string, updates: Partial<FormResponse>) => {
      const cleanPatch = stripUndefined(updates);
      if (mode === 'firebase') {
        let previous: FormResponse[] = [];
        setFbFormResponses((prev) => {
          previous = prev;
          return prev.map((r) => (r.id === id ? { ...r, ...cleanPatch } : r));
        });
        pushToast('Response updated.');
        await commitFirestoreMutation(
          updateDoc(doc(db, 'form_responses', id), cleanPatch),
          () => setFbFormResponses(previous),
          OperationType.UPDATE,
          `form_responses/${id}`,
          'Could not update response row.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          formResponses: prev.formResponses.map((r) => (r.id === id ? { ...r, ...cleanPatch } : r)),
        }));
        pushToast('Response updated.');
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const deleteFormResponse = useCallback(
    async (id: string): Promise<boolean> => {
      const target = latestDataRef.current.formResponses.find((r) => r.id === id);
      const ok = await requestConfirm({
        title: 'Delete Submitted Response?',
        message: `Are you sure you want to delete the response submitted by "${target?.respondentName || 'this student'}"? This cannot be undone.`,
        confirmLabel: 'Yes, Delete Row',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: FormResponse[] = [];
        setFbFormResponses((prev) => {
          previous = prev;
          return prev.filter((r) => r.id !== id);
        });
        pushToast('Response row removed.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'form_responses', id)),
          () => setFbFormResponses(previous),
          OperationType.DELETE,
          `form_responses/${id}`,
          'Could not delete form response.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          formResponses: prev.formResponses.filter((r) => r.id !== id),
        }));
        pushToast('Response row removed.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const saveSession = useCallback(
    async (session: CampusSession, notify = false) => {
      const cleanSession = stripUndefined(session);
      if (mode === 'firebase') {
        let previous: CampusSession[] = [];
        setFbSessions((prev) => {
          previous = prev;
          const exists = prev.some((s) => s.id === cleanSession.id);
          return exists
            ? prev.map((s) => (s.id === cleanSession.id ? cleanSession : s))
            : [cleanSession, ...prev];
        });
        pushToast(
          cleanSession.status === 'live'
            ? 'Presentation session started & student notified.'
            : cleanSession.status === 'completed'
            ? 'Session marked completed.'
            : 'Session saved.'
        );
        await commitFirestoreMutation(
          setDoc(doc(db, 'sessions', cleanSession.id), cleanSession),
          () => setFbSessions(previous),
          OperationType.WRITE,
          `sessions/${cleanSession.id}`,
          'Could not save session.'
        );
      } else {
        setPreviewStore((prev) => {
          const exists = prev.sessions.some((s) => s.id === cleanSession.id);
          return {
            ...prev,
            sessions: exists
              ? prev.sessions.map((s) => (s.id === cleanSession.id ? cleanSession : s))
              : [cleanSession, ...prev.sessions],
          };
        });
        pushToast(
          cleanSession.status === 'live'
            ? 'Presentation session started & student notified.'
            : cleanSession.status === 'completed'
            ? 'Session marked completed.'
            : 'Session saved.'
        );
      }
      if (notify) {
        void emitNotification({
          title:
            cleanSession.status === 'live'
              ? `Presentation live: ${cleanSession.title}`
              : `Session scheduled: ${cleanSession.title}`,
          message: cleanSession.presenterStudentName
            ? `${cleanSession.presenterStudentName} is invited to present.`
            : `${cleanSession.batchName} · ${new Date(cleanSession.startAt).toLocaleString()}`,
          type: 'session',
          recipientRole: 'student',
          recipientId: cleanSession.presenterStudentId,
          targetId: cleanSession.id,
        });
      }
    },
    [commitFirestoreMutation, emitNotification, mode, pushToast]
  );

  const deleteSession = useCallback(
    async (id: string): Promise<boolean> => {
      const target = latestDataRef.current.sessions.find((s) => s.id === id);
      const ok = await requestConfirm({
        title: 'Delete Session?',
        message: `Are you sure you want to delete "${target?.title || 'this session'}"?`,
        confirmLabel: 'Yes, Delete Session',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: CampusSession[] = [];
        setFbSessions((prev) => {
          previous = prev;
          return prev.filter((s) => s.id !== id);
        });
        pushToast('Session removed.', 'info');
        return commitFirestoreMutation(
          deleteDoc(doc(db, 'sessions', id)),
          () => setFbSessions(previous),
          OperationType.DELETE,
          `sessions/${id}`,
          'Could not delete session.'
        );
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          sessions: prev.sessions.filter((s) => s.id !== id),
        }));
        pushToast('Session removed.', 'info');
        return true;
      }
    },
    [commitFirestoreMutation, mode, pushToast, requestConfirm]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        setFbNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        await updateDoc(doc(db, 'notifications', id), { read: true }).catch(() => {});
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        }));
      }
    },
    [mode]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    if (mode === 'firebase') {
      setFbNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      pushToast('All notifications marked read.', 'info');
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      }
      await batch.commit().catch(() => {});
    } else {
      setPreviewStore((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      }));
      pushToast('All notifications marked read.', 'info');
    }
  }, [mode, notifications, pushToast]);

  const saveSettings = useCallback(
    async (next: WorkspaceSettings) => {
      const payload = stripUndefined({ ...next, updatedAt: new Date().toISOString() });
      if (mode === 'firebase') {
        let previous: WorkspaceSettings = DEFAULT_SETTINGS;
        setFbSettings((prev) => {
          previous = prev;
          return payload;
        });
        pushToast('Campus settings updated.');
        await commitFirestoreMutation(
          setDoc(doc(db, 'settings', 'campus'), payload),
          () => setFbSettings(previous),
          OperationType.WRITE,
          'settings/campus',
          'Could not save settings.'
        );
      } else {
        setPreviewStore((prev) => ({ ...prev, settings: payload }));
        pushToast('Campus settings updated.');
      }
    },
    [commitFirestoreMutation, mode, pushToast]
  );

  const addStaffAdmin = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password?: string;
      title: string;
      staffRole: StaffAdmin['staffRole'];
      skipVerificationEmail?: boolean;
    }): Promise<{
      ok: boolean;
      error?: string;
      createdNewAuth?: boolean;
      passwordApplied?: boolean;
      resetEmailSent?: boolean;
      verificationEmailSent?: boolean;
      emailAlreadyInUse?: boolean;
      staffEmail?: string;
      staffName?: string;
    }> => {
      const rawEmail = payload.email.trim();
      const normalizedEmail = rawEmail.toLowerCase();
      const cleanName = payload.fullName.trim().slice(0, 115);
      const cleanTitle = payload.title.trim().slice(0, 95) || 'Batch 5 Admin';

      if (!cleanName || !normalizedEmail || !normalizedEmail.includes('@')) {
        return { ok: false, error: 'Valid full name and email address are required.' };
      }

      if (isDeveloperAdminEmail(normalizedEmail)) {
        return { ok: false, error: 'This email is already the primary owner account.' };
      }

      const existingStaffRecord = staffAdmins.find(
        (s) => s.email.toLowerCase() === normalizedEmail
      );
      if (existingStaffRecord && existingStaffRecord.uid) {
        return {
          ok: false,
          error:
            'This email is already linked in Admin Staff. Use the Reset button or Firebase Console Authentication Users to change its password.',
        };
      }

      if (mode !== 'firebase') {
        const staffDoc: StaffAdmin = stripUndefined({
          id: makeId('staff'),
          fullName: cleanName,
          email: normalizedEmail,
          staffRole: payload.staffRole,
          title: cleanTitle,
          status: 'active',
          addedBy: account?.displayName || 'Sir Tatheer',
          createdAt: new Date().toISOString(),
        });
        setPreviewStore((prev) => ({ ...prev, staffAdmins: [...prev.staffAdmins, staffDoc] }));
        pushToast(`Added ${cleanName} to Admin Staff.`);
        return {
          ok: true,
          createdNewAuth: false,
          passwordApplied: false,
          staffEmail: normalizedEmail,
          staffName: cleanName,
        };
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const msg = 'Adding a new staff admin account requires an internet connection.';
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }

      try {
        // Check if this user already has a /users doc in Firestore (handle mixed-case legacy emails)
        let existingSnap = await getDocs(
          query(collection(db, 'users'), where('email', '==', normalizedEmail), limit(1))
        );
        if (existingSnap.empty && rawEmail !== normalizedEmail) {
          existingSnap = await getDocs(
            query(collection(db, 'users'), where('email', '==', rawEmail), limit(1))
          );
        }
        let staffUid: string | undefined;
        let createdNewAuth = false;
        let passwordApplied = false;
        let resetEmailSent = false;
        let verificationEmailSent = false;

        if (!existingSnap.empty) {
          const existingUser = existingSnap.docs[0].data() as UserAccount;
          staffUid = existingUser.uid;
          await setDoc(
            doc(db, 'users', staffUid),
            stripUndefined({
              uid: staffUid,
              email: existingUser.email,
              displayName: cleanName || existingUser.displayName,
              ...(existingUser.photoUrl ? { photoUrl: existingUser.photoUrl } : {}),
              role: 'teacher' as const,
              profileCompleted: true,
              updatedAt: new Date().toISOString(),
            })
          );
          if (payload.password) {
            try {
              await sendPasswordReset(existingUser.email || normalizedEmail);
              resetEmailSent = true;
            } catch {
              resetEmailSent = false;
            }
          }
        } else {
          const staffPwStrength = validatePasswordStrength(payload.password || '');
          if (!payload.password || !staffPwStrength.valid) {
            return {
              ok: false,
              error:
                staffPwStrength.errors[0] ||
                'No existing account found for this email. Set a strong initial password (8+ chars, uppercase, lowercase & number).',
            };
          }
          const created = await createStaffAuthUser(
            cleanName,
            normalizedEmail,
            payload.password,
            { skipVerificationEmail: payload.skipVerificationEmail }
          );
          staffUid = created.uid;
          createdNewAuth = true;
          passwordApplied = true;
          verificationEmailSent = created.verificationEmailSent;
          await setDoc(
            doc(db, 'users', staffUid),
            stripUndefined({
              uid: staffUid,
              email: normalizedEmail,
              displayName: cleanName,
              role: 'teacher' as const,
              profileCompleted: true,
              updatedAt: new Date().toISOString(),
            })
          );
        }

        const staffDoc: StaffAdmin = stripUndefined({
          id: existingStaffRecord?.id || makeId('staff'),
          ...(staffUid ? { uid: staffUid } : {}),
          fullName: cleanName,
          email: normalizedEmail,
          staffRole: payload.staffRole,
          title: cleanTitle,
          status: 'active',
          addedBy: existingStaffRecord?.addedBy || account?.displayName || 'Admin',
          createdAt: existingStaffRecord?.createdAt || new Date().toISOString(),
        });
        await setDoc(doc(db, 'staff_admins', staffDoc.id), staffDoc);
        logSecurityEvent('admin.staff_created', {
          staffRole: payload.staffRole,
          createdNewAuth,
        });
        pushToast(
          createdNewAuth
            ? `Admin created: ${cleanName}. Ready to sign in with the email & password you entered.`
            : `Admin linked: ${cleanName}. Previous account password stays active.`
        );
        return {
          ok: true,
          createdNewAuth,
          passwordApplied,
          resetEmailSent,
          verificationEmailSent,
          staffEmail: normalizedEmail,
          staffName: cleanName,
        };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const emailAlreadyInUse = code === 'auth/email-already-in-use';
        const msg = emailAlreadyInUse
          ? `An account for "${normalizedEmail}" already exists in Firebase Authentication. For security, existing passwords cannot be overwritten from the browser — open Firebase Console → Authentication → Users to update or delete it (no Gmail inbox needed), or send a password reset email.`
          : getAuthErrorMessage(err);
        pushToast(msg, 'error');
        return { ok: false, error: msg, emailAlreadyInUse, staffEmail: normalizedEmail };
      }
    },
    [account?.displayName, mode, pushToast, staffAdmins]
  );

  const updateStaffAdmin = useCallback(
    async (staff: StaffAdmin) => {
      if (staff.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        pushToast('Primary owner account cannot be deactivated.', 'error');
        return;
      }
      const cleanStaff = stripUndefined(staff);
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'staff_admins', cleanStaff.id), cleanStaff);
          if (cleanStaff.uid) {
            await updateDoc(doc(db, 'users', cleanStaff.uid), {
              role: cleanStaff.status === 'active' ? 'teacher' : 'student',
              updatedAt: new Date().toISOString(),
            });
          }
        } catch (err) {
          pushToast('Could not update staff status.', 'error');
          handleFirestoreError(err, OperationType.UPDATE, `staff_admins/${cleanStaff.id}`);
        }
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          staffAdmins: prev.staffAdmins.map((s) => (s.id === cleanStaff.id ? cleanStaff : s)),
        }));
      }
      pushToast(`Updated ${cleanStaff.fullName}.`);
    },
    [mode, pushToast]
  );

  const removeStaffAdmin = useCallback(
    async (staff: StaffAdmin): Promise<boolean> => {
      if (staff.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() || staff.isOwner) {
        pushToast('Primary owner account cannot be removed.', 'error');
        return false;
      }
      if (staff.email.toLowerCase() === account?.email.toLowerCase()) {
        pushToast('You cannot remove your own currently signed-in admin access.', 'error');
        return false;
      }
      const ok = await requestConfirm({
        title: 'Remove Admin Access?',
        message: `Are you sure you want to remove "${staff.fullName}" (${staff.email}) from admin staff?`,
        confirmLabel: 'Yes, Remove Admin',
        tone: 'danger',
      });
      if (!ok) return false;

      if (mode === 'firebase') {
        let previous: StaffAdmin[] = [];
        setFbStaffAdmins((prev) => {
          previous = prev;
          return prev.filter((s) => s.id !== staff.id);
        });
        pushToast(`Removed ${staff.fullName} from admin staff.`, 'info');
        try {
          await deleteDoc(doc(db, 'staff_admins', staff.id));
          if (staff.uid) {
            await updateDoc(doc(db, 'users', staff.uid), {
              role: 'student',
              updatedAt: new Date().toISOString(),
            });
          }
          return true;
        } catch (err) {
          setFbStaffAdmins(previous);
          pushToast('Could not remove staff admin.', 'error');
          handleFirestoreError(err, OperationType.DELETE, `staff_admins/${staff.id}`);
          return false;
        }
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          staffAdmins: prev.staffAdmins.filter((s) => s.id !== staff.id),
        }));
        pushToast(`Removed ${staff.fullName} from admin staff.`, 'info');
        return true;
      }
    },
    [account?.email, mode, pushToast, requestConfirm]
  );

  // Emergency Auto-Backup, Manual Download, Restore & Workspace Clear
  const [adminAutoBackups, setAdminAutoBackups] = useState<Array<AutoBackupRecord<AdminBackupPayload>>>(() =>
    loadLocalAutoBackups<AdminBackupPayload>(ADMIN_AUTOBACKUP_STORAGE_KEY)
  );
  const [studentAutoBackups, setStudentAutoBackups] = useState<Array<AutoBackupRecord<StudentBackupPayload>>>(() =>
    loadLocalAutoBackups<StudentBackupPayload>(STUDENT_AUTOBACKUP_STORAGE_KEY)
  );
  const lastAdminBackupFingerprintRef = useRef('');
  const lastStudentBackupFingerprintRef = useRef('');

  const buildCurrentAdminBackup = useCallback(
    (): AdminBackupPayload =>
      createAdminBackupPayload({
        createdByEmail: account?.email || 'admin',
        batches,
        students,
        assignments,
        submissions,
        announcements,
        forms,
        formResponses,
        sessions,
        notifications,
        settings,
      }),
    [
      account?.email,
      announcements,
      assignments,
      batches,
      formResponses,
      forms,
      notifications,
      sessions,
      settings,
      students,
      submissions,
    ]
  );

  const buildCurrentStudentBackup = useCallback(
    (): StudentBackupPayload =>
      createStudentBackupPayload({
        studentProfile: currentStudentProfile,
        accountUid: account?.uid,
        accountEmail: account?.email,
        accountName: account?.displayName,
        batches,
        assignments,
        submissions,
        announcements,
        forms,
        formResponses,
        sessions,
      }),
    [
      account?.displayName,
      account?.email,
      account?.uid,
      announcements,
      assignments,
      batches,
      currentStudentProfile,
      formResponses,
      forms,
      sessions,
      submissions,
    ]
  );

  // Automatic local emergency snapshot for Admins whenever data changes
  useEffect(() => {
    if (mode === 'signed_out' || account?.role !== 'teacher') return;
    if (settings.autoBackupEnabled === false || dataLoading) return;
    const totalRecords =
      batches.length +
      students.length +
      assignments.length +
      submissions.length +
      announcements.length +
      forms.length +
      formResponses.length +
      sessions.length;
    if (totalRecords === 0) return;

    const fingerprint = `${mode}:${batches.length}:${students.length}:${assignments.length}:${submissions.length}:${announcements.length}:${forms.length}:${formResponses.length}:${sessions.length}`;
    if (lastAdminBackupFingerprintRef.current === fingerprint) return;

    const timer = window.setTimeout(() => {
      const compact = compactAdminBackupForLocalStorage(buildCurrentAdminBackup());
      const nowIso = new Date().toISOString();
      const summary = `${batches.length} classes · ${students.length} students · ${assignments.length} tasks · ${forms.length} forms`;
      const updated = saveLocalAutoBackup(ADMIN_AUTOBACKUP_STORAGE_KEY, {
        id: makeId('autobkp'),
        createdAt: nowIso,
        summary,
        payload: compact,
      });
      lastAdminBackupFingerprintRef.current = fingerprint;
      setAdminAutoBackups(updated);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [
    account?.role,
    announcements.length,
    assignments.length,
    batches.length,
    buildCurrentAdminBackup,
    dataLoading,
    formResponses.length,
    forms.length,
    mode,
    sessions.length,
    settings.autoBackupEnabled,
    students.length,
    submissions.length,
  ]);

  // Automatic local emergency snapshot for Students (strictly scoped to own data)
  useEffect(() => {
    if (mode === 'signed_out' || account?.role !== 'student' || dataLoading) return;
    const stuPayload = compactStudentBackupForLocalStorage(buildCurrentStudentBackup());
    const fingerprint = `${mode}:${account.uid}:${stuPayload.counts.assignments}:${stuPayload.counts.submissions}:${stuPayload.counts.announcements}:${stuPayload.counts.forms}:${stuPayload.counts.formResponses}`;
    if (lastStudentBackupFingerprintRef.current === fingerprint) return;

    const timer = window.setTimeout(() => {
      const nowIso = new Date().toISOString();
      const summary = `${stuPayload.counts.assignments} tasks · ${stuPayload.counts.submissions} submissions · ${stuPayload.counts.announcements} notices`;
      const updated = saveLocalAutoBackup(STUDENT_AUTOBACKUP_STORAGE_KEY, {
        id: makeId('stubkp'),
        createdAt: nowIso,
        summary,
        payload: stuPayload,
      });
      lastStudentBackupFingerprintRef.current = fingerprint;
      setStudentAutoBackups(updated);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [account?.role, account?.uid, buildCurrentStudentBackup, dataLoading, mode]);

  const triggerAdminAutoBackupNow = useCallback(() => {
    const compact = compactAdminBackupForLocalStorage(buildCurrentAdminBackup());
    const nowIso = new Date().toISOString();
    const summary = `${compact.counts.batches} classes · ${compact.counts.students} students · ${compact.counts.assignments} tasks · ${compact.counts.forms} forms`;
    const updated = saveLocalAutoBackup(ADMIN_AUTOBACKUP_STORAGE_KEY, {
      id: makeId('autobkp'),
      createdAt: nowIso,
      summary,
      payload: compact,
    });
    setAdminAutoBackups(updated);
    pushToast('Emergency local snapshot saved.', 'success');
  }, [buildCurrentAdminBackup, pushToast]);

  const downloadAdminBackup = useCallback(() => {
    const fullBackup = buildCurrentAdminBackup();
    const datePart = new Date().toISOString().slice(0, 10);
    downloadBackupJson(`smit-edu-admin-backup-${datePart}.json`, fullBackup);
    const compact = compactAdminBackupForLocalStorage(fullBackup);
    const updated = saveLocalAutoBackup(ADMIN_AUTOBACKUP_STORAGE_KEY, {
      id: makeId('autobkp'),
      createdAt: fullBackup.createdAt,
      summary: `${fullBackup.counts.batches} classes · ${fullBackup.counts.students} students · ${fullBackup.counts.assignments} tasks · ${fullBackup.counts.forms} forms`,
      payload: compact,
    });
    setAdminAutoBackups(updated);
    pushToast('Emergency admin backup (.json) downloaded.', 'success');
  }, [buildCurrentAdminBackup, pushToast]);

  const downloadStudentBackup = useCallback(() => {
    const stuBackup = buildCurrentStudentBackup();
    const datePart = new Date().toISOString().slice(0, 10);
    const slug = (stuBackup.studentId || stuBackup.studentName || 'student')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    downloadBackupJson(`smit-edu-student-backup-${slug}-${datePart}.json`, stuBackup);
    const compact = compactStudentBackupForLocalStorage(stuBackup);
    const updated = saveLocalAutoBackup(STUDENT_AUTOBACKUP_STORAGE_KEY, {
      id: makeId('stubkp'),
      createdAt: stuBackup.createdAt,
      summary: `${stuBackup.counts.assignments} tasks · ${stuBackup.counts.submissions} submissions · ${stuBackup.counts.announcements} notices`,
      payload: compact,
    });
    setStudentAutoBackups(updated);
    pushToast('Your student backup (.json) downloaded.', 'success');
  }, [buildCurrentStudentBackup, pushToast]);

  const restoreAdminBackup = useCallback(
    async (backup: AdminBackupPayload): Promise<boolean> => {
      const d = backup.data;
      const restoredSettings: WorkspaceSettings = stripUndefined({
        ...DEFAULT_SETTINGS,
        ...d.settings,
        updatedAt: new Date().toISOString(),
      });

      if (mode !== 'firebase') {
        setPreviewStore((prev) => ({
          ...prev,
          batches: d.batches,
          students: d.students,
          assignments: d.assignments,
          submissions: d.submissions,
          announcements: d.announcements,
          forms: d.forms,
          formResponses: d.formResponses,
          sessions: d.sessions,
          notifications: d.notifications,
          settings: restoredSettings,
        }));
        setActiveClassId('all');
        pushToast('Workspace restored from emergency backup.');
        return true;
      }

      setFbBatches(d.batches);
      setFbStudents(d.students);
      setFbAssignments(d.assignments);
      setFbSubmissions(d.submissions);
      setFbAnnouncements(d.announcements);
      setFbForms(d.forms);
      setFbFormResponses(d.formResponses);
      setFbSessions(d.sessions);
      setFbNotifications(d.notifications);
      setFbSettings(restoredSettings);
      setActiveClassId('all');

      const entries: Array<{ col: string; id: string; data: unknown }> = [
        ...d.batches.map((x) => ({ col: 'batches', id: x.id, data: stripUndefined(x) })),
        ...d.students.map((x) => ({ col: 'students', id: x.id, data: stripUndefined(x) })),
        ...d.assignments.map((x) => ({ col: 'assignments', id: x.id, data: stripUndefined(x) })),
        ...d.submissions.map((x) => ({ col: 'submissions', id: x.id, data: stripUndefined(x) })),
        ...d.announcements.map((x) => ({ col: 'announcements', id: x.id, data: stripUndefined(x) })),
        ...d.forms.map((x) => ({ col: 'forms', id: x.id, data: stripUndefined(x) })),
        ...d.formResponses.map((x) => ({ col: 'form_responses', id: x.id, data: stripUndefined(x) })),
        ...d.sessions.map((x) => ({ col: 'sessions', id: x.id, data: stripUndefined(x) })),
        ...d.notifications.map((x) => ({ col: 'notifications', id: x.id, data: stripUndefined(x) })),
        { col: 'settings', id: 'campus', data: restoredSettings },
      ];

      try {
        for (let i = 0; i < entries.length; i += 380) {
          const chunk = entries.slice(i, i + 380);
          const batch = writeBatch(db);
          for (const item of chunk) {
            batch.set(doc(db, item.col, item.id), item.data as Record<string, unknown>);
          }
          await commitFirestoreMutation(
            batch.commit(),
            () => {},
            OperationType.WRITE,
            'backup_restore',
            'Backup restore failed. Please verify admin permissions.'
          );
        }
        pushToast('Workspace restored from emergency backup.');
        return true;
      } catch {
        pushToast('Could not restore backup to Firestore.', 'error');
        return false;
      }
    },
    [commitFirestoreMutation, mode, pushToast, setActiveClassId]
  );

  const clearAllCampusData = useCallback(async (): Promise<boolean> => {
    // Save a final local safety snapshot right before clearing
    try {
      const compact = compactAdminBackupForLocalStorage(buildCurrentAdminBackup());
      if (
        compact.counts.batches +
          compact.counts.students +
          compact.counts.assignments +
          compact.counts.forms >
        0
      ) {
        const updated = saveLocalAutoBackup(ADMIN_AUTOBACKUP_STORAGE_KEY, {
          id: makeId('pre_reset'),
          createdAt: new Date().toISOString(),
          summary: `Pre-reset snapshot (${compact.counts.batches} classes · ${compact.counts.students} students)`,
          payload: compact,
        });
        setAdminAutoBackups(updated);
      }
    } catch {
      // ignore local backup errors before clear
    }

    if (mode !== 'firebase') {
      setPreviewStore((prev) => ({
        ...prev,
        batches: [],
        students: [],
        assignments: [],
        submissions: [],
        announcements: [],
        forms: [],
        formResponses: [],
        sessions: [],
        notifications: [],
      }));
      setActiveClassId('all');
      pushToast('All campus data cleared. Workspace is now empty.', 'info');
      return true;
    }

    const previous = {
      batches: fbBatches,
      students: fbStudents,
      assignments: fbAssignments,
      submissions: fbSubmissions,
      announcements: fbAnnouncements,
      forms: fbForms,
      formResponses: fbFormResponses,
      sessions: fbSessions,
      notifications: fbNotifications,
    };

    setFbBatches([]);
    setFbStudents([]);
    setFbAssignments([]);
    setFbSubmissions([]);
    setFbAnnouncements([]);
    setFbForms([]);
    setFbFormResponses([]);
    setFbSessions([]);
    setFbNotifications([]);
    setActiveClassId('all');
    saveCachedCampusData(null);

    const targetCols = [
      'batches',
      'students',
      'assignments',
      'submissions',
      'announcements',
      'forms',
      'form_responses',
      'sessions',
      'notifications',
    ];

    try {
      const refsToDelete: Array<ReturnType<typeof doc>> = [];
      for (const colName of targetCols) {
        const snap = await getDocs(collection(db, colName));
        for (const d of snap.docs) {
          refsToDelete.push(d.ref);
        }
      }
      for (let i = 0; i < refsToDelete.length; i += 380) {
        const chunk = refsToDelete.slice(i, i + 380);
        const batch = writeBatch(db);
        for (const ref of chunk) {
          batch.delete(ref);
        }
        await commitFirestoreMutation(
          batch.commit(),
          () => {},
          OperationType.DELETE,
          'clear_all_campus_data',
          'Could not clear all data. Please check permissions.'
        );
      }
      pushToast('All campus data cleared. Workspace is completely reset.', 'info');
      return true;
    } catch {
      setFbBatches(previous.batches);
      setFbStudents(previous.students);
      setFbAssignments(previous.assignments);
      setFbSubmissions(previous.submissions);
      setFbAnnouncements(previous.announcements);
      setFbForms(previous.forms);
      setFbFormResponses(previous.formResponses);
      setFbSessions(previous.sessions);
      setFbNotifications(previous.notifications);
      pushToast('Failed to clear workspace data.', 'error');
      return false;
    }
  }, [
    buildCurrentAdminBackup,
    commitFirestoreMutation,
    fbAnnouncements,
    fbAssignments,
    fbBatches,
    fbFormResponses,
    fbForms,
    fbNotifications,
    fbSessions,
    fbStudents,
    fbSubmissions,
    mode,
    pushToast,
    setActiveClassId,
  ]);

  const overlayValue: CampusUiOverlayContextValue = useMemo(
    () => ({
      toasts,
      dismissToast,
      confirmState,
      resolveConfirm,
      pushAlerts,
      dismissPushAlert,
    }),
    [confirmState, dismissPushAlert, dismissToast, pushAlerts, resolveConfirm, toasts]
  );

  const value: CampusContextValue = useMemo(
    () => ({
      authReady,
      firebaseUser,
      account,
      mode,
      loginWithGoogle,
      loginWithEmailPassword,
      loginAdminWithEmailPassword,
      loginAdminWithGoogle,
      resendAdminVerificationEmail,
      requestPasswordReset,
      changeStudentPassword,
      provisionStudentAccount,
      enterPreview,
      switchPreviewStudent,
      logout,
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
      settings,
      currentStudentProfile,
      dataLoading,
      dbConnected,
      isOnline,
      pendingOfflineWrites,
      retryConnection,
      pushToast,
      requestConfirm,
      browserPushStatus,
      requestBrowserPushPermission,
      registerNotificationClickHandler,
      adminAutoBackups,
      studentAutoBackups,
      triggerAdminAutoBackupNow,
      downloadAdminBackup,
      restoreAdminBackup,
      downloadStudentBackup,
      clearAllCampusData,
      activeClassId,
      activeClass,
      setActiveClassId,
      seedSampleData,
      resetPreviewData,
      completeStudentOnboarding,
      saveStudent,
      bulkUpdateStudents,
      bulkDeleteStudents,
      importStudentsBatch,
      deleteStudent,
      saveBatch,
      deleteBatch,
      saveAssignment,
      updateAssignmentSchedule,
      deleteAssignment,
      submitAssignment,
      unsubmitAssignment,
      toggleSubmissionCheck,
      evaluateSubmission,
      saveAnnouncement,
      deleteAnnouncement,
      saveForm,
      deleteForm,
      submitFormResponse,
      updateFormResponse,
      deleteFormResponse,
      saveSession,
      deleteSession,
      markNotificationRead,
      markAllNotificationsRead,
      saveSettings,
      addStaffAdmin,
      updateStaffAdmin,
      removeStaffAdmin,
    }),
    [
      account,
      activeClass,
      activeClassId,
      addStaffAdmin,
      adminAutoBackups,
      announcements,
      assignments,
      authReady,
      batches,
      browserPushStatus,
      bulkDeleteStudents,
      bulkUpdateStudents,
      changeStudentPassword,
      clearAllCampusData,
      completeStudentOnboarding,
      currentStudentProfile,
      dataLoading,
      dbConnected,
      deleteAnnouncement,
      deleteAssignment,
      deleteBatch,
      deleteForm,
      deleteFormResponse,
      deleteSession,
      deleteStudent,
      downloadAdminBackup,
      downloadStudentBackup,
      enterPreview,
      evaluateSubmission,
      firebaseUser,
      formResponses,
      forms,
      importStudentsBatch,
      isOnline,
      loginAdminWithEmailPassword,
      loginAdminWithGoogle,
      loginWithEmailPassword,
      loginWithGoogle,
      logout,
      markAllNotificationsRead,
      markNotificationRead,
      mode,
      notifications,
      pendingOfflineWrites,
      provisionStudentAccount,
      pushToast,
      registerNotificationClickHandler,
      removeStaffAdmin,
      requestBrowserPushPermission,
      requestConfirm,
      requestPasswordReset,
      resendAdminVerificationEmail,
      resetPreviewData,
      restoreAdminBackup,
      retryConnection,
      saveAnnouncement,
      saveAssignment,
      saveBatch,
      saveForm,
      saveSession,
      saveSettings,
      saveStudent,
      seedSampleData,
      sessions,
      setActiveClassId,
      settings,
      staffAdmins,
      studentAutoBackups,
      students,
      submissions,
      submitAssignment,
      submitFormResponse,
      switchPreviewStudent,
      toggleSubmissionCheck,
      triggerAdminAutoBackupNow,
      unsubmitAssignment,
      updateAssignmentSchedule,
      updateFormResponse,
      updateStaffAdmin,
    ]
  );

  return (
    <CampusContext.Provider value={value}>
      <CampusUiOverlayContext.Provider value={overlayValue}>
        {children}
      </CampusUiOverlayContext.Provider>
    </CampusContext.Provider>
  );
}

export function useCampus(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('useCampus must be used inside CampusProvider');
  return ctx;
}

export function useCampusOverlay(): CampusUiOverlayContextValue {
  const ctx = useContext(CampusUiOverlayContext);
  if (!ctx) throw new Error('useCampusOverlay must be used inside CampusProvider');
  return ctx;
}

