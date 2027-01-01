import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { CampusProvider, useCampus, useCampusOverlay } from "./context/CampusContext";
import { ConfirmDialog, PushNotificationStack, ToastContainer } from "./components/ui/Primitives";
import { resolveNotificationTarget } from "./utils/academicLogic";
const LandingWebsite = lazy(
  () => import("./components/marketing/LandingWebsite").then((m) => ({ default: m.LandingWebsite }))
);
const SignInScreen = lazy(
  () => import("./components/auth/SignInScreen").then((m) => ({ default: m.SignInScreen }))
);
const AdminLoginScreen = lazy(
  () => import("./components/auth/AdminLoginScreen").then((m) => ({ default: m.AdminLoginScreen }))
);
const ResetPasswordPage = lazy(
  () => import("./components/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage }))
);
const PortalShell = lazy(
  () => import("./components/layout/PortalShell").then((m) => ({ default: m.PortalShell }))
);
const ShareableFormView = lazy(
  () => import("./components/forms/ShareableFormView").then((m) => ({ default: m.ShareableFormView }))
);
const CreateAssignmentModal = lazy(
  () => import("./components/teacher/CreateAssignmentModal").then((m) => ({
    default: m.CreateAssignmentModal
  }))
);
const TeacherDashboard = lazy(
  () => import("./components/teacher/TeacherDashboard").then((m) => ({ default: m.TeacherDashboard }))
);
const TeacherClasses = lazy(
  () => import("./components/teacher/TeacherClasses").then((m) => ({ default: m.TeacherClasses }))
);
const TeacherAssignments = lazy(
  () => import("./components/teacher/TeacherAssignments").then((m) => ({ default: m.TeacherAssignments }))
);
const TeacherSubmittedAssignments = lazy(
  () => import("./components/teacher/TeacherSubmittedAssignments").then((m) => ({
    default: m.TeacherSubmittedAssignments
  }))
);
const TeacherAnnouncements = lazy(
  () => import("./components/teacher/TeacherAnnouncements").then((m) => ({
    default: m.TeacherAnnouncements
  }))
);
const TeacherForms = lazy(
  () => import("./components/teacher/TeacherForms").then((m) => ({ default: m.TeacherForms }))
);
const TeacherStudents = lazy(
  () => import("./components/teacher/TeacherStudents").then((m) => ({ default: m.TeacherStudents }))
);
const TeacherReports = lazy(
  () => import("./components/teacher/TeacherReports").then((m) => ({ default: m.TeacherReports }))
);
const TeacherStaff = lazy(
  () => import("./components/teacher/TeacherStaff").then((m) => ({ default: m.TeacherStaff }))
);
const TeacherSettings = lazy(
  () => import("./components/teacher/TeacherSettings").then((m) => ({ default: m.TeacherSettings }))
);
const TeacherAttendance = lazy(
  () => import("./components/teacher/TeacherAttendance").then((m) => ({ default: m.TeacherAttendance }))
);
const TeacherSessions = lazy(
  () => import("./components/teacher/TeacherSessions").then((m) => ({ default: m.TeacherSessions }))
);
const AssignmentDetailView = lazy(
  () => import("./components/teacher/AssignmentDetailView").then((m) => ({ default: m.AssignmentDetailView }))
);
const StudentDashboard = lazy(
  () => import("./components/student/StudentDashboard").then((m) => ({ default: m.StudentDashboard }))
);
const StudentAssignments = lazy(
  () => import("./components/student/StudentAssignments").then((m) => ({ default: m.StudentAssignments }))
);
const StudentForms = lazy(
  () => import("./components/student/StudentForms").then((m) => ({ default: m.StudentForms }))
);
const StudentResults = lazy(
  () => import("./components/student/StudentResults").then((m) => ({ default: m.StudentResults }))
);
const StudentProfilePage = lazy(
  () => import("./components/student/StudentProfilePage").then((m) => ({ default: m.StudentProfilePage }))
);
const STUDENT_PAGE_STORAGE_KEY = "smit_edu_student_page_v1";
const TEACHER_PAGE_STORAGE_KEY = "smit_edu_teacher_page_v1";
const VALID_STUDENT_PAGES = /* @__PURE__ */ new Set([
  "dashboard",
  "assignments",
  "forms",
  "results",
  "profile"
]);
const VALID_TEACHER_PAGES = /* @__PURE__ */ new Set([
  "dashboard",
  "classes",
  "assignments",
  "submitted_assignments",
  "forms",
  "announcements",
  "students",
  "attendance",
  "reports",
  "staff",
  "sessions",
  "settings"
]);
function readInitialStudentPage() {
  try {
    const raw = localStorage.getItem(STUDENT_PAGE_STORAGE_KEY);
    if (raw && VALID_STUDENT_PAGES.has(raw)) return raw;
  } catch {
  }
  return "dashboard";
}
function readInitialTeacherPage() {
  try {
    const raw = localStorage.getItem(TEACHER_PAGE_STORAGE_KEY);
    if (raw && VALID_TEACHER_PAGES.has(raw)) return raw;
  } catch {
  }
  return "dashboard";
}
function resolveRouteFromLocation() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(window.location.search);
  if (path === "/admin" || params.get("view") === "admin") {
    return "admin";
  }
  if (path === "/signin" || path === "/login" || params.get("view") === "signin") {
    return "signin";
  }
  return "website";
}
const TEACHER_TITLES = {
  dashboard: "Dashboard",
  classes: "Classes",
  assignments: "Assignments",
  submitted_assignments: "Submitted Assignments",
  forms: "Forms",
  announcements: "Announcements",
  students: "Students",
  attendance: "Attendance",
  sessions: "Sessions",
  notifications: "Notifications",
  reports: "Analytics",
  staff: "Staff & Admins",
  settings: "Settings"
};
const STUDENT_TITLES = {
  dashboard: "Dashboard",
  assignments: "Assignments",
  forms: "Forms",
  results: "Results",
  profile: "Profile"
};
function ShellFallback() {
  return <div className="min-h-screen bg-[#FFFFFF]" aria-hidden="true" />;
}
function TabFallback() {
  return <div className="space-y-4 animate-pulse" aria-hidden="true">
      <div className="h-24 rounded-xl bg-white border border-[#DCE7F7]" />
      <div className="h-44 rounded-xl bg-white border border-[#DCE7F7]" />
    </div>;
}
function CampusOverlayHost({
  onOpenNotification,
  showPushAlerts = false,
  showConfirm = true
}) {
  const {
    toasts,
    dismissToast,
    confirmState,
    resolveConfirm,
    pushAlerts,
    dismissPushAlert
  } = useCampusOverlay();
  return <>
      {showPushAlerts && <PushNotificationStack
    alerts={pushAlerts}
    onOpen={onOpenNotification}
    onDismiss={dismissPushAlert}
  />}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      {showConfirm && <ConfirmDialog
    open={Boolean(confirmState)}
    title={confirmState?.title || "Confirm Action"}
    message={confirmState?.message || "Are you sure you want to proceed?"}
    confirmLabel={confirmState?.confirmLabel}
    cancelLabel={confirmState?.cancelLabel}
    tone={confirmState?.tone}
    onConfirm={() => resolveConfirm(true)}
    onCancel={() => resolveConfirm(false)}
  />}
    </>;
}
function CampusAppInner() {
  const {
    account,
    mode,
    assignments,
    markNotificationRead,
    registerNotificationClickHandler
  } = useCampus();
  const [teacherPageState, setTeacherPageState] = useState(readInitialTeacherPage);
  const [teacherHistory, setTeacherHistory] = useState([]);
  const [selectedTeacherAssignment, setSelectedTeacherAssignment] = useState(null);
  const liveSelectedAssignment = selectedTeacherAssignment ? assignments.find((a) => a.id === selectedTeacherAssignment.id) || null : null;
  const teacherPage = teacherPageState;
  const setTeacherPage = useCallback(
    (p) => {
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
  const [studentPageState, setStudentPageState] = useState(readInitialStudentPage);
  const [studentHistory, setStudentHistory] = useState([]);
  const studentPage = studentPageState;
  const setStudentPage = useCallback((p) => {
    setStudentPageState((prev) => {
      if (prev !== p) {
        setStudentHistory((h) => [...h.slice(-9), prev]);
      }
      return p;
    });
  }, []);
  const [globalSearch, setGlobalSearch] = useState("");
  const [route, setRoute] = useState(() => resolveRouteFromLocation());
  const [focusedTarget, setFocusedTarget] = useState(null);
  const [activeShareFormId, setActiveShareFormId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("form");
  });
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [proposalPreset, setProposalPreset] = useState(null);
  const [createAnnOpen, setCreateAnnOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [announcementFormPreset, setAnnouncementFormPreset] = useState(null);
  useEffect(() => {
    try {
      localStorage.setItem(STUDENT_PAGE_STORAGE_KEY, studentPage);
    } catch {
    }
  }, [studentPage]);
  useEffect(() => {
    try {
      localStorage.setItem(TEACHER_PAGE_STORAGE_KEY, teacherPage);
    } catch {
    }
  }, [teacherPage]);
  useEffect(() => {
    if (mode !== "signed_out" && account && (route === "signin" || mode === "preview")) {
      const nextRoute = account.role === "teacher" ? "admin" : "website";
      if (route !== nextRoute) {
        const target = account.role === "teacher" ? "/admin" : "/";
        window.history.replaceState({}, "", target);
        setRoute(nextRoute);
      }
    }
  }, [account, mode, route]);
  useEffect(() => {
    if (mode === "signed_out" || !account) return;
    const timer = window.setTimeout(() => {
      if (account.role === "teacher") {
        void import("./components/teacher/TeacherDashboard");
        void import("./components/teacher/TeacherClasses");
        void import("./components/teacher/TeacherAssignments");
        void import("./components/teacher/TeacherSubmittedAssignments");
        void import("./components/teacher/TeacherForms");
        void import("./components/teacher/TeacherStudents");
        void import("./components/teacher/TeacherAnnouncements");
        void import("./components/teacher/TeacherReports");
        void import("./components/teacher/TeacherStaff");
        void import("./components/teacher/TeacherSettings");
        void import("./components/teacher/CreateAssignmentModal");
      } else {
        void import("./components/student/StudentDashboard");
        void import("./components/student/StudentAssignments");
        void import("./components/student/StudentForms");
        void import("./components/student/StudentResults");
        void import("./components/student/StudentProfilePage");
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [account, mode]);
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveShareFormId(params.get("form"));
      setRoute(resolveRouteFromLocation());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const navigateRoute = (nextRoute) => {
    const targetPath = nextRoute === "admin" ? "/admin" : nextRoute === "signin" ? "/signin" : "/";
    window.history.pushState({}, "", targetPath);
    setActiveShareFormId(null);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: "auto" });
  };
  const openShareForm = useCallback((formId) => {
    const nextUrl = `/?form=${encodeURIComponent(formId)}`;
    window.history.pushState({}, "", nextUrl);
    setActiveShareFormId(formId);
  }, []);
  const exitShareForm = () => {
    window.history.pushState({}, "", "/");
    setActiveShareFormId(null);
    setRoute("website");
  };
  const handleOpenNotification = useCallback(
    (notif) => {
      void markNotificationRead(notif.id);
      if (!account) return;
      const resolved = resolveNotificationTarget(notif, account.role);
      if (account.role === "student") {
        if (resolved.shareFormId) {
          setStudentPage("forms");
          openShareForm(resolved.shareFormId);
          return;
        }
        setStudentPage(resolved.page);
        setFocusedTarget({
          type: notif.type,
          targetId: resolved.targetId,
          nonce: Date.now()
        });
      } else {
        setTeacherPage(resolved.page);
        setFocusedTarget({
          type: notif.type,
          targetId: resolved.targetId,
          nonce: Date.now()
        });
      }
    },
    [account, markNotificationRead, openShareForm, setStudentPage, setTeacherPage]
  );
  useEffect(() => {
    return registerNotificationClickHandler(handleOpenNotification);
  }, [handleOpenNotification, registerNotificationClickHandler]);
  if (activeShareFormId) {
    return <Suspense fallback={<ShellFallback />}>
        <ShareableFormView formId={activeShareFormId} onExit={exitShareForm} />
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm />
      </Suspense>;
  }
  if (route === "reset-password") {
    return <Suspense fallback={<ShellFallback />}>
        <ResetPasswordPage onBackToSignIn={() => navigateRoute("signin")} />
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm={false} />
      </Suspense>;
  }
  if (route === "admin" && (mode === "signed_out" || !account || account.role !== "teacher")) {
    return <Suspense fallback={<ShellFallback />}>
        <AdminLoginScreen onBackToWebsite={() => navigateRoute("website")} />
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm={false} />
      </Suspense>;
  }
  if (mode === "signed_out" || !account) {
    return <Suspense fallback={<ShellFallback />}>
        {route === "signin" ? <SignInScreen
      onBackToWebsite={() => navigateRoute("website")}
      onOpenAdminLogin={() => navigateRoute("admin")}
    /> : <LandingWebsite
      onOpenSignIn={() => navigateRoute("signin")}
      onOpenAdminLogin={() => navigateRoute("admin")}
      onOpenShareForm={openShareForm}
    />}
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts={false} showConfirm={false} />
      </Suspense>;
  }
  if (account.role === "teacher") {
    const openNewAssignment = () => {
      setEditingAssignment(null);
      setProposalPreset(null);
      setAssignmentModalOpen(true);
    };
    const openEditAssignment = (asgn) => {
      setProposalPreset(null);
      setEditingAssignment(asgn);
      setAssignmentModalOpen(true);
    };
    const openConvertProposal = (preset) => {
      setEditingAssignment(null);
      setProposalPreset(preset);
      setAssignmentModalOpen(true);
    };
    const safeTeacherPage = VALID_TEACHER_PAGES.has(teacherPage) ? teacherPage : "dashboard";
    const canTeacherGoBack = Boolean(liveSelectedAssignment) || addStudentOpen || teacherHistory.length > 0 || safeTeacherPage !== "dashboard";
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
      setTeacherPageState("dashboard");
    };
    const handleSendFormToAnnouncements = (preset) => {
      setAnnouncementFormPreset(preset);
      setTeacherPage("announcements");
    };
    return <Suspense fallback={<ShellFallback />}>
        <PortalShell
      role="teacher"
      activePage={safeTeacherPage}
      onNavigate={(p) => setTeacherPage(p)}
      canGoBack={canTeacherGoBack}
      onBack={handleTeacherBack}
      onNotificationClick={handleOpenNotification}
      pageTitle={TEACHER_TITLES[safeTeacherPage]}
      breadcrumbs={["SMIT Edu", "Admin Portal", TEACHER_TITLES[safeTeacherPage]]}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
    >
          <Suspense fallback={<TabFallback />}>
            {safeTeacherPage === "dashboard" && <TeacherDashboard
      onNavigate={setTeacherPage}
      onOpenCreateAssignment={openNewAssignment}
      onOpenCreateAnnouncement={() => {
        setTeacherPage("announcements");
        setCreateAnnOpen(true);
      }}
      onOpenAddStudent={() => {
        setTeacherPage("students");
        setAddStudentOpen(true);
      }}
    />}
            {safeTeacherPage === "classes" && <TeacherClasses
      onNavigate={setTeacherPage}
      onOpenAddStudent={() => {
        setTeacherPage("students");
        setAddStudentOpen(true);
      }}
      onOpenCreateAnnouncement={() => {
        setTeacherPage("announcements");
        setCreateAnnOpen(true);
      }}
    />}
            {safeTeacherPage === "assignments" && (liveSelectedAssignment ? <AssignmentDetailView
      assignment={liveSelectedAssignment}
      onBack={() => setSelectedTeacherAssignment(null)}
      onOpenShareForm={openShareForm}
    /> : <TeacherAssignments
      globalSearch={globalSearch}
      onOpenCreateAssignment={openNewAssignment}
      onEditAssignment={openEditAssignment}
      onSelectAssignment={setSelectedTeacherAssignment}
      onConvertProposal={openConvertProposal}
      onNavigate={setTeacherPage}
      onOpenShareForm={openShareForm}
    />)}
            {safeTeacherPage === "submitted_assignments" && <TeacherSubmittedAssignments
      globalSearch={globalSearch}
      onOpenShareForm={openShareForm}
    />}
            {safeTeacherPage === "forms" && <TeacherForms
      onOpenShareForm={openShareForm}
      onConvertProposal={openConvertProposal}
      onSendFormToAnnouncements={handleSendFormToAnnouncements}
    />}
            {safeTeacherPage === "announcements" && <TeacherAnnouncements
      openCreateAnn={createAnnOpen}
      onOpenCreateAnn={() => setCreateAnnOpen(true)}
      onCloseCreateAnn={() => setCreateAnnOpen(false)}
      formPreset={announcementFormPreset}
      onClearFormPreset={() => setAnnouncementFormPreset(null)}
      onOpenShareForm={openShareForm}
    />}
            {safeTeacherPage === "students" && <TeacherStudents
      globalSearch={globalSearch}
      openAddStudent={addStudentOpen}
      onOpenAddStudent={() => setAddStudentOpen(true)}
      onCloseAddStudent={() => setAddStudentOpen(false)}
    />}
            {safeTeacherPage === "reports" && <TeacherReports />}
            {safeTeacherPage === "staff" && <TeacherStaff />}
            {safeTeacherPage === "sessions" && <TeacherSessions />}`n            {safeTeacherPage === "settings" && <TeacherSettings />}
          </Suspense>
        </PortalShell>

        {assignmentModalOpen && <Suspense fallback={null}>
            <CreateAssignmentModal
      key={editingAssignment?.id || proposalPreset?.sourceResponseId || "new"}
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
          </Suspense>}
        <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts showConfirm />
      </Suspense>;
  }
  const canStudentGoBack = studentHistory.length > 0 || studentPage !== "dashboard";
  const handleStudentBack = () => {
    if (studentHistory.length > 0) {
      const prevPage = studentHistory[studentHistory.length - 1];
      setStudentHistory((h) => h.slice(0, -1));
      setStudentPageState(prevPage);
      return;
    }
    setStudentPageState("dashboard");
  };
  return <Suspense fallback={<ShellFallback />}>
      <PortalShell
    role="student"
    activePage={studentPage}
    onNavigate={(p) => setStudentPage(p)}
    canGoBack={canStudentGoBack}
    onBack={handleStudentBack}
    onNotificationClick={handleOpenNotification}
    pageTitle={STUDENT_TITLES[studentPage]}
    breadcrumbs={["SMIT Edu", "Student Portal", STUDENT_TITLES[studentPage]]}
    globalSearch={globalSearch}
    onGlobalSearchChange={setGlobalSearch}
  >
        <Suspense fallback={<TabFallback />}>
          {studentPage === "dashboard" && <StudentDashboard onNavigate={setStudentPage} onOpenShareForm={openShareForm} />}
          {studentPage === "assignments" && <StudentAssignments focusTarget={focusedTarget} searchQuery={globalSearch} />}
          {studentPage === "forms" && <StudentForms onOpenShareForm={openShareForm} />}
          {studentPage === "results" && <StudentResults focusTarget={focusedTarget} />}
          {studentPage === "profile" && <StudentProfilePage />}
        </Suspense>
      </PortalShell>
      <CampusOverlayHost onOpenNotification={handleOpenNotification} showPushAlerts showConfirm />
    </Suspense>;
}
function App() {
  return <CampusProvider>
      <CampusAppInner />
    </CampusProvider>;
}
export {
  App as default
};
