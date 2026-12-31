import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { CampusProvider, useCampus, useCampusOverlay } from './context/CampusContext';
import { ConfirmDialog, PushNotificationStack, ToastContainer } from './components/ui/Primitives';
import { resolveNotificationTarget } from './utils/academicLogic';
import type {
  Assignment,
  NotificationItem,
  StudentNavPage,
  TeacherNavPage,
} from './types/academic';

const LandingWebsite = lazy(() =>
  import('./components/marketing/LandingWebsite').then((m) => ({ default: m.LandingWebsite }))
);
const SignInScreen = lazy(() =>
  import('./components/auth/SignInScreen').then((m) => ({ default: m.SignInScreen }))
);
const AdminLoginScreen = lazy(() =>
  import('./components/auth/AdminLoginScreen').then((m) => ({ default: m.AdminLoginScreen }))
);
const PortalShell = lazy(() =>
  import('./components/layout/PortalShell').then((m) => ({ default: m.PortalShell }))
);
const ShareableFormView = lazy(() =>
  import('./components/forms/ShareableFormView').then((m) => ({ default: m.ShareableFormView }))
);

const CreateAssignmentModal = lazy(() =>
  import('./components/teacher/CreateAssignmentModal').then((m) => ({
    default: m.CreateAssignmentModal,
  }))
);
const TeacherDashboard = lazy(() =>
  import('./components/teacher/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
const TeacherClasses = lazy(() =>
  import('./components/teacher/TeacherClasses').then((m) => ({ default: m.TeacherClasses }))
);
const TeacherAssignments = lazy(() =>
  import('./components/teacher/TeacherAssignments').then((m) => ({ default: m.TeacherAssignments }))
);
const TeacherSubmittedAssignments = lazy(() =>
  import('./components/teacher/TeacherSubmittedAssignments').then((m) => ({
    default: m.TeacherSubmittedAssignments,
  }))
);
const TeacherAnnouncements = lazy(() =>
  import('./components/teacher/TeacherAnnouncements').then((m) => ({
    default: m.TeacherAnnouncements,
  }))
);
const TeacherForms = lazy(() =>
  import('./components/teacher/TeacherForms').then((m) => ({ default: m.TeacherForms }))
);
const TeacherStudents = lazy(() =>
  import('./components/teacher/TeacherStudents').then((m) => ({ default: m.TeacherStudents }))
);
const TeacherReports = lazy(() =>
  import('./components/teacher/TeacherReports').then((m) => ({ default: m.TeacherReports }))
);
const TeacherStaff = lazy(() =>
  import('./components/teacher/TeacherStaff').then((m) => ({ default: m.TeacherStaff }))
);
const TeacherSettings = lazy(() =>
  import('./components/teacher/TeacherSettings').then((m) => ({ default: m.TeacherSettings }))
);
const AssignmentDetailView = lazy(() =>
  import('./components/teacher/AssignmentDetailView').then((m) => ({ default: m.AssignmentDetailView }))
);

const StudentDashboard = lazy(() =>
  import('./components/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const StudentAssignments = lazy(() =>
  import('./components/student/StudentAssignments').then((m) => ({ default: m.StudentAssignments }))
);
const StudentForms = lazy(() =>
  import('./components/student/StudentForms').then((m) => ({ default: m.StudentForms }))
);
const StudentResults = lazy(() =>
  import('./components/student/StudentResults').then((m) => ({ default: m.StudentResults }))
);
const StudentProfilePage = lazy(() =>
  import('./components/student/StudentProfilePage').then((m) => ({ default: m.StudentProfilePage }))
);

type PublicRoute = 'website' | 'signin' | 'admin';

const STUDENT_PAGE_STORAGE_KEY = 'smit_edu_student_page_v1';
const TEACHER_PAGE_STORAGE_KEY = 'smit_edu_teacher_page_v1';

const VALID_STUDENT_PAGES = new Set<StudentNavPage>([
  'dashboard',
  'assignments',
  'forms',
  'results',
  'profile',
]);

const VALID_TEACHER_PAGES = new Set<TeacherNavPage>([
  'dashboard',
  'classes',
  'assignments',
  'submitted_assignments',
  'forms',
  'announcements',
  'students',
  'reports',
  'staff',
  'settings',
]);

function readInitialStudentPage(): StudentNavPage {
  try {
    const raw = localStorage.getItem(STUDENT_PAGE_STORAGE_KEY) as StudentNavPage | null;
    if (raw && VALID_STUDENT_PAGES.has(raw)) return raw;
  } catch {
    // ignore
  }
  return 'dashboard';
}

function readInitialTeacherPage(): TeacherNavPage {
  try {
    const raw = localStorage.getItem(TEACHER_PAGE_STORAGE_KEY) as TeacherNavPage | null;
    if (raw && VALID_TEACHER_PAGES.has(raw)) return raw;
  } catch {
    // ignore
  }
  return 'dashboard';
}

function resolveRouteFromLocation(): PublicRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  if (path === '/admin' || params.get('view') === 'admin') {
    return 'admin';
  }
  if (path === '/signin' || path === '/login' || params.get('view') === 'signin') {
    return 'signin';
  }
  return 'website';
}

const TEACHER_TITLES: Record<TeacherNavPage, string> = {
  dashboard: 'Dashboard',
  classes: 'Classes',
  assignments: 'Assignments',
  submitted_assignments: 'Submitted Assignments',
  forms: 'Forms',
  announcements: 'Announcements',
  students: 'Students',
  sessions: 'Sessions',
  notifications: 'Notifications',
  reports: 'Analytics',
  staff: 'Staff & Admins',
  settings: 'Settings',
};

const STUDENT_TITLES: Record<StudentNavPage, string> = {
  dashboard: 'Dashboard',
  assignments: 'Assignments',
  forms: 'Forms',
  results: 'Results',
  profile: 'Profile',
};

export interface FocusedNotificationTarget {
  type: NotificationItem['type'];
  targetId?: string;
  nonce: number;
}

function ShellFallback() {
  return <div className="min-h-screen bg-[#FFFFFF]" aria-hidden="true" />;
}

function TabFallback() {
  return (
    <div className="space-y-4 animate-pulse" aria-hidden="true">
      <div className="h-24 rounded-xl bg-white border border-[#DCE7F7]" />
      <div className="h-44 rounded-xl bg-white border border-[#DCE7F7]" />
    </div>
  );
}

function CampusOverlayHost({
  onOpenNotification,
  showPushAlerts = false,
  showConfirm = true,
}: {
  onOpenNotification: (notif: NotificationItem) => void;
  showPushAlerts?: boolean;
  showConfirm?: boolean;
}) {
  const {
    toasts,
    dismissToast,
    confirmState,
    resolveConfirm,
    pushAlerts,
    dismissPushAlert,
  } = useCampusOverlay();

  return (
    <>
      {showPushAlerts && (
        <PushNotificationStack
          alerts={pushAlerts}
          onOpen={onOpenNotification}
          onDismiss={dismissPushAlert}
        />
      )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      {showConfirm && (
        <ConfirmDialog
          open={Boolean(confirmState)}
          title={confirmState?.title || 'Confirm Action'}
          message={confirmState?.message || 'Are you sure you want to proceed?'}
          confirmLabel={confirmState?.confirmLabel}
          cancelLabel={confirmState?.cancelLabel}
          tone={confirmState?.tone}
          onConfirm={() => resolveConfirm(true)}
          onCancel={() => resolveConfirm(false)}
        />
      )}
    </>
  );
}

function CampusAppInner() {
  const {
    account,
    mode,
    assignments,
    markNotificationRead,
    registerNotificationClickHandler,
  } = useCampus();
  const [teacherPageState, setTeacherPageState] = useState<TeacherNavPage>(readInitialTeacherPage);
  const [teacherHistory, setTeacherHistory] = useState<TeacherNavPage[]>([]);
  const [selectedTeacherAssignment, setSelectedTeacherAssignment] = useState<Assignment | null>(null);
  const liveSelectedAssignment = selectedTeacherAssignment
    ? assignments.find((a) => a.id === selectedTeacherAssignment.id) || null
    : null;
  const teacherPage = teacherPageState;
  const setTeacherPage = useCallback(
    (p: TeacherNavPage) => {
      setSelectedTeacherAssignment(null);
      setTeacherPageState((prev) => {
        if (prev !== p) {
          setTeacherHistory((h) => [...h.slice(-9), prev]);
        }
        return p;
      });
    },
    []
  );
  const [studentPageState, setStudentPageState] = useState<StudentNavPage>(readInitialStudentPage);
  const [studentHistory, setStudentHistory] = useState<StudentNavPage[]>([]);
  const studentPage = studentPageState;
  const setStudentPage = useCallback((p: StudentNavPage) => {
    setStudentPageState((prev) => {
      if (prev !== p) {
        setStudentHistory((h) => [...h.slice(-9), prev]);
      }
      return p;
    });
  }, []);
  const [globalSearch, setGlobalSearch] = useState('');
  const [route, setRoute] = useState<PublicRoute>(() => resolveRouteFromLocation());
  const [focusedTarget, setFocusedTarget] = useState<FocusedNotificationTarget | null>(null);

  // Shareable form route (?form=<id>)
  const [activeShareFormId, setActiveShareFormId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('form');
  });

  // Shared teacher modals & announcement form attachment preset
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [proposalPreset, setProposalPreset] = useState<{
    title: string;
    studentIds: string[];
    sourceFormId: string;
    sourceResponseId: string;
  } | null>(null);
  const [createAnnOpen, setCreateAnnOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [announcementFormPreset, setAnnouncementFormPreset] = useState<{
    formId: string;
    formTitle: string;
    formUrl: string;
    batchName: string;
  } | null>(null);

  // Persist active workspace tab so reopening the website restores the exact portal panel immediately
  useEffect(() => {
    try {
      localStorage.setItem(STUDENT_PAGE_STORAGE_KEY, studentPage);
    } catch {
      // ignore
    }
  }, [studentPage]);

  useEffect(() => {
    try {
      localStorage.setItem(TEACHER_PAGE_STORAGE_KEY, teacherPage);
    } catch {
      // ignore
    }
  }, [teacherPage]);

  // Normalize URL cleanly once signed in or switching preview workspace roles
  useEffect(() => {
    if (mode !== 'signed_out' && account && (route === 'signin' || mode === 'preview')) {
      const nextRoute: PublicRoute = account.role === 'teacher' ? 'admin' : 'website';
      if (route !== nextRoute) {
        const target = account.role === 'teacher' ? '/admin' : '/';
        window.history.replaceState({}, '', target);
        setRoute(nextRoute);
      }
    }
  }, [account, mode, route]);

  // Background idle prefetch for instant tab switching inside Student / Teacher portals
  useEffect(() => {
    if (mode === 'signed_out' || !account) return;
    const timer = window.setTimeout(() => {
      if (account.role === 'teacher') {
        void import('./components/teacher/TeacherDashboard');
        void import('./components/teacher/TeacherClasses');
        void import('./components/teacher/TeacherAssignments');
        void import('./components/teacher/TeacherSubmittedAssignments');
        void import('./components/teacher/TeacherForms');
        void import('./components/teacher/TeacherStudents');
        void import('./components/teacher/TeacherAnnouncements');
        void import('./components/teacher/TeacherReports');
        void import('./components/teacher/TeacherStaff');
        void import('./components/teacher/TeacherSettings');
        void import('./components/teacher/CreateAssignmentModal');
      } else {
        void import('./components/student/StudentDashboard');
        void import('./components/student/StudentAssignments');
        void import('./components/student/StudentForms');
        void import('./components/student/StudentResults');
        void import('./components/student/StudentProfilePage');
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [account, mode]);

  // Sync browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveShareFormId(params.get('form'));
      setRoute(resolveRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateRoute = (nextRoute: PublicRoute) => {
    const targetPath = nextRoute === 'admin' ? '/admin' : nextRoute === 'signin' ? '/signin' : '/';
    window.history.pushState({}, '', targetPath);
    setActiveShareFormId(null);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openShareForm = useCallback((formId: string) => {
    const nextUrl = `/?form=${encodeURIComponent(formId)}`;
    window.history.pushState({}, '', nextUrl);
    setActiveShareFormId(formId);
  }, []);

  const exitShareForm = () => {
    window.history.pushState({}, '', '/');
    setActiveShareFormId(null);
    setRoute('website');
  };

  const handleOpenNotification = useCallback(
    (notif: NotificationItem) => {
      void markNotificationRead(notif.id);
      if (!account) return;

      const resolved = resolveNotificationTarget(notif, account.role);
      if (account.role === 'student') {
        if (resolved.shareFormId) {
          setStudentPage('forms');
          openShareForm(resolved.shareFormId);
          return;
        }
        setStudentPage(resolved.page as StudentNavPage);
        setFocusedTarget({
          type: notif.type,
          targetId: resolved.targetId,
          nonce: Date.now(),
        });
      } else {
        setTeacherPage(resolved.page as TeacherNavPage);
        setFocusedTarget({
          type: notif.type,
          targetId: resolved.targetId,
          nonce: Date.now(),
        });
      }
    },
    [account, markNotificationRead, openShareForm, setStudentPage, setTeacherPage]
  );

  useEffect(() => {
    return registerNotificationClickHandler(handleOpenNotification);
  }, [handleOpenNotification, registerNotificationClickHandler]);

  if (activeShareFormId) {
    return (
      <Suspense fallback={<ShellFallback />}>
        <ShareableFormView formId={activeShareFormId} onExit={exitShareForm} />
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm />
      </Suspense>
    );
  }

  // Dedicated /admin guard: non-admin users NEVER enter the Teacher/Admin Portal
  if (route === 'admin' && (mode === 'signed_out' || !account || account.role !== 'teacher')) {
    return (
      <Suspense fallback={<ShellFallback />}>
        <AdminLoginScreen onBackToWebsite={() => navigateRoute('website')} />
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm={false} />
      </Suspense>
    );
  }

  if (mode === 'signed_out' || !account) {
    return (
      <Suspense fallback={<ShellFallback />}>
        {route === 'signin' ? (
          <SignInScreen
            onBackToWebsite={() => navigateRoute('website')}
            onOpenAdminLogin={() => navigateRoute('admin')}
          />
        ) : (
          <LandingWebsite
            onOpenSignIn={() => navigateRoute('signin')}
            onOpenAdminLogin={() => navigateRoute('admin')}
            onOpenShareForm={openShareForm}
          />
        )}
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm={false} />
      </Suspense>
    );
  }

  if (account.role === 'teacher') {
    const openNewAssignment = () => {
      setEditingAssignment(null);
      setProposalPreset(null);
      setAssignmentModalOpen(true);
    };

    const openEditAssignment = (asgn: Assignment) => {
      setProposalPreset(null);
      setEditingAssignment(asgn);
      setAssignmentModalOpen(true);
    };

    const openConvertProposal = (preset: {
      title: string;
      studentIds: string[];
      sourceFormId: string;
      sourceResponseId: string;
    }) => {
      setEditingAssignment(null);
      setProposalPreset(preset);
      setAssignmentModalOpen(true);
    };

    const safeTeacherPage: TeacherNavPage = VALID_TEACHER_PAGES.has(teacherPage)
      ? teacherPage
      : 'dashboard';

    const canTeacherGoBack =
      Boolean(liveSelectedAssignment) || addStudentOpen || teacherHistory.length > 0 || safeTeacherPage !== 'dashboard';

    const handleTeacherBack = () => {
      if (liveSelectedAssignment) {
        setSelectedTeacherAssignment(null);
        return;
      }
      if (addStudentOpen) {
        setAddStudentOpen(false);
        return;
      }
      if (teacherHistory.length > 0) {
        const prevPage = teacherHistory[teacherHistory.length - 1];
        setTeacherHistory((h) => h.slice(0, -1));
        setTeacherPageState(prevPage);
        return;
      }
      setTeacherPageState('dashboard');
    };

    const handleSendFormToAnnouncements = (preset: {
      formId: string;
      formTitle: string;
      formUrl: string;
      batchName: string;
    }) => {
      setAnnouncementFormPreset(preset);
      setTeacherPage('announcements');
    };

    return (
      <Suspense fallback={<ShellFallback />}>
        <PortalShell
          role="teacher"
          activePage={safeTeacherPage}
          onNavigate={(p) => setTeacherPage(p as TeacherNavPage)}
          canGoBack={canTeacherGoBack}
          onBack={handleTeacherBack}
          onNotificationClick={handleOpenNotification}
          pageTitle={TEACHER_TITLES[safeTeacherPage]}
          breadcrumbs={['SMIT Edu', 'Admin Portal', TEACHER_TITLES[safeTeacherPage]]}
          globalSearch={globalSearch}
          onGlobalSearchChange={setGlobalSearch}
        >
          <Suspense fallback={<TabFallback />}>
            {safeTeacherPage === 'dashboard' && (
              <TeacherDashboard
                onNavigate={setTeacherPage}
                onOpenCreateAssignment={openNewAssignment}
                onOpenCreateAnnouncement={() => {
                  setTeacherPage('announcements');
                  setCreateAnnOpen(true);
                }}
                onOpenAddStudent={() => {
                  setTeacherPage('students');
                  setAddStudentOpen(true);
                }}
              />
            )}
            {safeTeacherPage === 'classes' && (
              <TeacherClasses
                onNavigate={setTeacherPage}
                onOpenAddStudent={() => {
                  setTeacherPage('students');
                  setAddStudentOpen(true);
                }}
                onOpenCreateAnnouncement={() => {
                  setTeacherPage('announcements');
                  setCreateAnnOpen(true);
                }}
              />
            )}
            {safeTeacherPage === 'assignments' && (
              liveSelectedAssignment ? (
                <AssignmentDetailView
                  assignment={liveSelectedAssignment}
                  onBack={() => setSelectedTeacherAssignment(null)}
                  onOpenShareForm={openShareForm}
                />
              ) : (
                <TeacherAssignments
                  globalSearch={globalSearch}
                  onOpenCreateAssignment={openNewAssignment}
                  onEditAssignment={openEditAssignment}
                  onSelectAssignment={setSelectedTeacherAssignment}
                  onConvertProposal={openConvertProposal}
                  onNavigate={setTeacherPage}
                  onOpenShareForm={openShareForm}
                />
              )
            )}
            {safeTeacherPage === 'submitted_assignments' && (
              <TeacherSubmittedAssignments
                globalSearch={globalSearch}
                onOpenShareForm={openShareForm}
              />
            )}
            {safeTeacherPage === 'forms' && (
              <TeacherForms
                onOpenShareForm={openShareForm}
                onConvertProposal={openConvertProposal}
                onSendFormToAnnouncements={handleSendFormToAnnouncements}
              />
            )}
            {safeTeacherPage === 'announcements' && (
              <TeacherAnnouncements
                openCreateAnn={createAnnOpen}
                onOpenCreateAnn={() => setCreateAnnOpen(true)}
                onCloseCreateAnn={() => setCreateAnnOpen(false)}
                formPreset={announcementFormPreset}
                onClearFormPreset={() => setAnnouncementFormPreset(null)}
                onOpenShareForm={openShareForm}
              />
            )}
            {safeTeacherPage === 'students' && (
              <TeacherStudents
                globalSearch={globalSearch}
                openAddStudent={addStudentOpen}
                onOpenAddStudent={() => setAddStudentOpen(true)}
                onCloseAddStudent={() => setAddStudentOpen(false)}
              />
            )}
            {safeTeacherPage === 'reports' && <TeacherReports />}
            {safeTeacherPage === 'staff' && <TeacherStaff />}
            {safeTeacherPage === 'settings' && <TeacherSettings />}
          </Suspense>
        </PortalShell>

        {assignmentModalOpen && (
          <Suspense fallback={null}>
            <CreateAssignmentModal
              key={
                editingAssignment?.id ||
                proposalPreset?.sourceResponseId ||
                'new'
              }
              open={assignmentModalOpen}
              onClose={() => {
                setAssignmentModalOpen(false);
                setEditingAssignment(null);
                setProposalPreset(null);
              }}
              initialAssignment={editingAssignment}
              presetStudentIds={proposalPreset?.studentIds}
              presetTitle={proposalPreset?.title}
              sourceFormId={proposalPreset?.sourceFormId}
              sourceResponseId={proposalPreset?.sourceResponseId}
            />
          </Suspense>
        )}
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts showConfirm />
      </Suspense>
    );
  }

  const canStudentGoBack = studentHistory.length > 0 || studentPage !== 'dashboard';

  const handleStudentBack = () => {
    if (studentHistory.length > 0) {
      const prevPage = studentHistory[studentHistory.length - 1];
      setStudentHistory((h) => h.slice(0, -1));
      setStudentPageState(prevPage);
      return;
    }
    setStudentPageState('dashboard');
  };

  return (
    <Suspense fallback={<ShellFallback />}>
      <PortalShell
        role="student"
        activePage={studentPage}
        onNavigate={(p) => setStudentPage(p as StudentNavPage)}
        canGoBack={canStudentGoBack}
        onBack={handleStudentBack}
        onNotificationClick={handleOpenNotification}
        pageTitle={STUDENT_TITLES[studentPage]}
        breadcrumbs={['SMIT Edu', 'Student Portal', STUDENT_TITLES[studentPage]]}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
      >
        <Suspense fallback={<TabFallback />}>
          {studentPage === 'dashboard' && (
            <StudentDashboard onNavigate={setStudentPage} onOpenShareForm={openShareForm} />
          )}
          {studentPage === 'assignments' && (
            <StudentAssignments focusTarget={focusedTarget} searchQuery={globalSearch} />
          )}
          {studentPage === 'forms' && <StudentForms onOpenShareForm={openShareForm} />}
          {studentPage === 'results' && <StudentResults focusTarget={focusedTarget} />}
          {studentPage === 'profile' && <StudentProfilePage />}
        </Suspense>
      </PortalShell>
      <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts showConfirm />
    </Suspense>
  );
}

export default function App() {
  return (
    <CampusProvider>
      <CampusAppInner />
    </CampusProvider>
  );
}
