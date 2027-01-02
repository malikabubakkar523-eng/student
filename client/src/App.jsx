import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { CampusProvider, useCampus, useCampusOverlay } from "./context/CampusContext";
import { ConfirmDialog, PushNotificationStack, ToastContainer } from "./components/ui/Primitives";
import { LandingWebsite } from "./components/marketing/LandingWebsite";
import { SignInScreen } from "./components/auth/SignInScreen";
import { resolveNotificationTarget } from "./utils/academicLogic";
import { lazyWithRetry } from "./utils/chunkRecovery";
import {
  STUDENT_PAGE_STORAGE_KEY,
  TEACHER_PAGE_STORAGE_KEY,
  VALID_STUDENT_PAGES,
  VALID_TEACHER_PAGES,
  TEACHER_TITLES,
  STUDENT_TITLES,
  readInitialStudentPage,
  readInitialTeacherPage,
  resolveRouteFromLocation
} from "./appRouting";
const lazyRetry = (importer) => lazyWithRetry(lazy, importer);
const AdminLoginScreen = lazyRetry(
  () => import("./components/auth/AdminLoginScreen").then((m) => ({ default: m.AdminLoginScreen }))
);
const ResetPasswordPage = lazyRetry(
  () => import("./components/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage }))
);
const PortalShell = lazyRetry(
  () => import("./components/layout/PortalShell").then((m) => ({ default: m.PortalShell }))
);
const ShareableFormView = lazyRetry(
  () => import("./components/forms/ShareableFormView").then((m) => ({ default: m.ShareableFormView }))
);
const CreateAssignmentModal = lazyRetry(
  () => import("./components/teacher/CreateAssignmentModal").then((m) => ({
    default: m.CreateAssignmentModal
  }))
);
const TeacherDashboard = lazyRetry(
  () => import("./components/teacher/TeacherDashboard").then((m) => ({ default: m.TeacherDashboard }))
);
const TeacherClasses = lazyRetry(
  () => import("./components/teacher/TeacherClasses").then((m) => ({ default: m.TeacherClasses }))
);
const TeacherAssignments = lazyRetry(
  () => import("./components/teacher/TeacherAssignments").then((m) => ({ default: m.TeacherAssignments }))
);
const TeacherSubmittedAssignments = lazyRetry(
  () => import("./components/teacher/TeacherSubmittedAssignments").then((m) => ({
    default: m.TeacherSubmittedAssignments
  }))
);
const TeacherAnnouncements = lazyRetry(
  () => import("./components/teacher/TeacherAnnouncements").then((m) => ({
    default: m.TeacherAnnouncements
  }))
);
const TeacherForms = lazyRetry(
  () => import("./components/teacher/TeacherForms").then((m) => ({ default: m.TeacherForms }))
);
const TeacherStudents = lazyRetry(
  () => import("./components/teacher/TeacherStudents").then((m) => ({ default: m.TeacherStudents }))
);
const TeacherReports = lazyRetry(
  () => import("./components/teacher/TeacherReports").then((m) => ({ default: m.TeacherReports }))
);
const TeacherStaff = lazyRetry(
  () => import("./components/teacher/TeacherStaff").then((m) => ({ default: m.TeacherStaff }))
);
const TeacherSettings = lazyRetry(
  () => import("./components/teacher/TeacherSettings").then((m) => ({ default: m.TeacherSettings }))
);
const TeacherAttendance = lazyRetry(
  () => import("./components/teacher/TeacherAttendance").then((m) => ({ default: m.TeacherAttendance }))
);
const TeacherSessions = lazyRetry(
  () => import("./components/teacher/TeacherSessions").then((m) => ({ default: m.TeacherSessions }))
);
const AssignmentDetailView = lazyRetry(
  () => import("./components/teacher/AssignmentDetailView").then((m) => ({ default: m.AssignmentDetailView }))
);
const StudentDashboard = lazyRetry(
  () => import("./components/student/StudentDashboard").then((m) => ({ default: m.StudentDashboard }))
);
const StudentAssignments = lazyRetry(
  () => import("./components/student/StudentAssignments").then((m) => ({ default: m.StudentAssignments }))
);
const StudentForms = lazyRetry(
  () => import("./components/student/StudentForms").then((m) => ({ default: m.StudentForms }))
);
const StudentResults = lazyRetry(
  () => import("./components/student/StudentResults").then((m) => ({ default: m.StudentResults }))
);
const StudentAnnouncements = lazyRetry(
  () => import("./components/student/StudentAnnouncements").then((m) => ({ default: m.StudentAnnouncements }))
);
const StudentProfilePage = lazyRetry(
  () => import("./components/student/StudentProfilePage").then((m) => ({ default: m.StudentProfilePage }))
);
const TwoFactorPromptModal = lazyRetry(
  () => import("./components/security/TwoFactorPromptModal").then((m) => ({ default: m.TwoFactorPromptModal }))
);
const StudentAiAssistant = lazyRetry(
  () => import("./components/student/StudentAiAssistant").then((m) => ({ default: m.StudentAiAssistant }))
);
const ShellFallback = () => <div className="min-h-screen bg-[#FFFFFF]" aria-hidden="true" />;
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
    offsetForToasts={toasts.length > 0}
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
    authReady,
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
    setFocusedTarget(null);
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
  const [tfaModalDismissedUid, setTfaModalDismissedUid] = useState(null);
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  const [aiFocusedAssignmentId, setAiFocusedAssignmentId] = useState("");
  const [aiExplainRequest, setAiExplainRequest] = useState(null);
  const handleOpenAiAssistant = useCallback(() => {
    setAiAssistantOpen(true);
  }, []);
  const handleAskAiAboutAssignment = useCallback((assignment) => {
    if (!assignment?.id) {
      setAiAssistantOpen(true);
      return;
    }
    setAiFocusedAssignmentId(assignment.id);
    setAiExplainRequest({ assignment, nonce: Date.now() });
    setAiAssistantOpen(true);
  }, []);
  const handleConsumeAiExplainRequest = useCallback(() => {
    setAiExplainRequest(null);
  }, []);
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
    if (mode !== "signed_out" && account && route !== "reset-password" && (route === "signin" || mode === "preview")) {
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
    const preload = () => {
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
        void import("./components/teacher/TeacherAttendance");
        void import("./components/teacher/TeacherSessions");
        void import("./components/teacher/TeacherSettings");
        void import("./components/teacher/AssignmentDetailView");
        void import("./components/teacher/CreateAssignmentModal");
      } else {
        void import("./components/student/StudentDashboard");
        void import("./components/student/StudentAssignments");
        void import("./components/student/StudentForms");
        void import("./components/student/StudentAnnouncements");
        void import("./components/student/StudentResults");
        void import("./components/student/StudentProfilePage");
        void import("./components/student/StudentAiAssistant");
      }
      void import("./components/security/TwoFactorPromptModal");
    };
    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(preload, { timeout: 600 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = window.setTimeout(preload, 100);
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
    const targetPath = nextRoute === "admin" ? "/admin" : nextRoute === "signin" ? "/signin" : nextRoute === "reset-password" ? "/reset-password" : "/";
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
  if (!authReady && !account && route !== "reset-password") {
    return <ShellFallback />;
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
            {safeTeacherPage === "sessions" && <TeacherSessions />}
            {safeTeacherPage === "settings" && <TeacherSettings />}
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
        <Suspense fallback={null}>
          <TwoFactorPromptModal
            open={Boolean(account && !account.twoFactorEnabled && tfaModalDismissedUid !== account.uid)}
            onClose={() => setTfaModalDismissedUid(account?.uid || "dismissed")}
          />
        </Suspense>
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
    headerAction={
      <button
        type="button"
        onClick={handleOpenAiAssistant}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-xs font-semibold text-[#005BFF] transition-colors cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>Study AI</span>
      </button>
    }
  >
        <Suspense fallback={<TabFallback />}>
          {studentPage === "dashboard" && <StudentDashboard onNavigate={setStudentPage} onOpenShareForm={openShareForm} onOpenAi={handleOpenAiAssistant} />}
          {studentPage === "assignments" && <StudentAssignments focusTarget={focusedTarget} searchQuery={globalSearch} onAskAi={handleAskAiAboutAssignment} />}
          {studentPage === "forms" && <StudentForms onOpenShareForm={openShareForm} />}
          {studentPage === "announcements" && <StudentAnnouncements focusTarget={focusedTarget} onOpenShareForm={openShareForm} />}
          {studentPage === "results" && <StudentResults focusTarget={focusedTarget} />}
          {studentPage === "profile" && <StudentProfilePage />}
        </Suspense>
      </PortalShell>
      <Suspense fallback={null}>
        <StudentAiAssistant
          open={aiAssistantOpen}
          onOpenChange={setAiAssistantOpen}
          focusedAssignmentId={aiFocusedAssignmentId}
          onFocusedAssignmentChange={setAiFocusedAssignmentId}
          pendingExplainRequest={aiExplainRequest}
          onConsumeExplainRequest={handleConsumeAiExplainRequest}
        />
      </Suspense>
      <Suspense fallback={null}>
        <TwoFactorPromptModal
          open={Boolean(account && !account.twoFactorEnabled && tfaModalDismissedUid !== account.uid)}
          onClose={() => setTfaModalDismissedUid(account?.uid || "dismissed")}
        />
      </Suspense>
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
