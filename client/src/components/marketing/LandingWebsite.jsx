import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Code2,
  Download,
  FileText,
  GraduationCap,
  History,
  IdCard,
  LayoutDashboard,
  Lock,
  Menu,
  Rocket,
  Smartphone,
  User,
  Users,
  X
} from "lucide-react";
import heroCampusBright from "../../assets/images/hero_campus_bright.webp";
import {
  PRESENTATION_HALL_IMAGE,
  SHAHEER_AVATAR_IMAGE,
  SIR_TATHEER_AWARD_IMAGE,
  STUDENT_AVATAR_F1,
  STUDENT_AVATAR_M1,
  STUDENT_AVATAR_M2,
  STUDENT_LAB_IMAGE,
  TEACHER_AVATAR_IMAGE
} from "../../data/seedData";
import { useCampus } from "../../context/CampusContext";
import { computeDashboardMetrics, formatShortDate } from "../../utils/academicLogic";
import { Avatar, BrandMark } from "../ui/Primitives";
import { PortalStepPreview } from "./PortalStepPreview";
gsap.registerPlugin(ScrollTrigger);
const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Student Portal", href: "#portals" },
  { label: "Features", href: "#features" },
  { label: "Updates", href: "#updates" },
  { label: "Faculty", href: "#faculty" }
];
const EXTRA_FEATURES = [
  {
    num: "05",
    title: "Real-Time Push Alerts",
    detail: "Receive instant header bell and browser notifications whenever new tasks, forms, or grades arrive.",
    icon: BellRing
  },
  {
    num: "06",
    title: "Versioned Project History",
    detail: "Every updated GitHub repository or deployment URL keeps its timestamped version trail intact.",
    icon: History
  },
  {
    num: "07",
    title: "Role-Verified Security",
    detail: "Separate student login and protected /admin workspace enforced with 2-Step Verification & multi-device controls.",
    icon: Lock
  },
  {
    num: "08",
    title: "Mobile-First Navigation",
    detail: "Dedicated 5-tab mobile navigation bar lets students submit work and check grades from any screen.",
    icon: Smartphone
  }
];
const FACULTY_MEMBERS = [
  {
    name: "Instructor",
    role: "Lead Faculty & Instructors",
    department: "Web & Mobile App Development",
    image: TEACHER_AVATAR_IMAGE,
    bio: "Winner of Educationist of the Year (Connected Pakistan Awards 2026). Leads full-stack architecture instruction, weekly code reviews, rubric evaluations, and capstone grading for All Cohorts.",
    focus: "Educationist of the Year 2026 \xB7 Full-Stack \xB7 Grading"
  },
  {
    name: "Sir Shaheer Hussain",
    role: "Academic Operations & Cohort Lead",
    department: "Academic Operations & Student Success",
    image: SHAHEER_AVATAR_IMAGE,
    bio: "Oversees multi-batch class management, student onboarding, attendance tracking, cohort surveys, and academic coordination.",
    focus: "Class Management \xB7 Forms \xB7 Student Support"
  }
];
const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Receive Brief & Push Alert",
    description: "Get an instant header notification when your instructor publishes an assignment or class form."
  },
  {
    num: "02",
    title: "Build & Engineer Clean Code",
    description: "Collaborate in the SMIT engineering lab with structured requirements, milestones, and technical standards."
  },
  {
    num: "03",
    title: "Submit Repository & Live URL",
    description: "Upload your project name, summary, GitHub repository link, and live deployment directly inside the portal."
  },
  {
    num: "04",
    title: "Review Marks & Grow",
    description: "Click any grade notification to open your evaluation breakdown, instructor remarks, and final score."
  }
];
const STUDENT_VOICES = [
  {
    quote: "Having one clean All Cohorts portal keeps every project brief, deadline reminder, and evaluation note from your instructor organized in one place.",
    name: "Muhammad Bilal Ahmed",
    role: "Web & Mobile App Development",
    avatar: STUDENT_AVATAR_M1
  },
  {
    quote: "Whenever an assignment is posted or graded, clicking the notification bell takes me straight to that task without hunting through menus.",
    name: "Ayesha Siddiqui",
    role: "Web & Mobile App Development",
    avatar: STUDENT_AVATAR_F1
  },
  {
    quote: "The mobile bottom bar and class forms load fast on phone and desktop, making project submissions predictable every single week.",
    name: "Usman Farooq",
    role: "Web & Mobile App Development",
    avatar: STUDENT_AVATAR_M2
  }
];
function LandingWebsite({
  onOpenSignIn,
  onOpenAdminLogin,
  onOpenShareForm
}) {
  const {
    mode,
    dbConnected,
    publicStats,
    batches,
    students,
    assignments,
    submissions,
    announcements,
    forms,
    formResponses,
    sessions,
    settings
  } = useCampus();
  const rootRef = useRef(null);
  const modulePreviewRef = useRef(null);
  const hasSwitchedModuleRef = useRef(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileDrawerRendered, setMobileDrawerRendered] = useState(false);
  const [activeNavHref, setActiveNavHref] = useState("#home");
  const [scrolledHeader, setScrolledHeader] = useState(false);
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const activeBatch = batches.length === 1 ? batches[0] : null;
  const batchName = batches.length > 1 ? "All Batches" : batches[0]?.name || "All Batches";
  const instructorName = activeBatch?.instructorName || batches[0]?.instructorName || "Instructor";
  const academicTerm = activeBatch?.term || settings?.academicTerm || "2026\u20132027";
  const metrics = useMemo(
    () => computeDashboardMetrics(students, assignments, submissions, forms, formResponses, sessions, "all"),
    [students, assignments, submissions, forms, formResponses, sessions]
  );
  const publishedAssignments = useMemo(
    () => assignments.filter((a) => a.status === "published"),
    [assignments]
  );
  const publishedForms = useMemo(
    () => forms.filter((f) => f.status === "published"),
    [forms]
  );
  const publishedAnnouncementsAll = useMemo(
    () => announcements.filter((a) => a.status === "published"),
    [announcements]
  );
  const publishedAnnouncements = useMemo(
    () => publishedAnnouncementsAll.slice(0, 3),
    [publishedAnnouncementsAll]
  );
  const gradedCount = useMemo(
    () => submissions.filter((s) => typeof s.marks === "number").length,
    [submissions]
  );
  const hasLivePublicStats = mode === "signed_out" && dbConnected === true && Boolean(publicStats);
  const totalStudentsCount = mode === "live"
    ? students.length
    : hasLivePublicStats
      ? Number(publicStats.studentsCount) || 0
      : students.length;
  const activeAssignmentsCount = mode === "live"
    ? publishedAssignments.length
    : hasLivePublicStats && typeof publicStats.assignmentsCount === "number"
      ? publicStats.assignmentsCount
      : publishedAssignments.length;
  const totalSubmissionsCount = mode === "live"
    ? metrics.totalSubmissions
    : hasLivePublicStats
      ? Number(publicStats.submissionsCount) || 0
      : metrics.totalSubmissions;
  const overallSubmissionRate = mode === "live"
    ? metrics.submissionRate
    : hasLivePublicStats && typeof publicStats.submissionRate === "number"
      ? publicStats.submissionRate
      : metrics.submissionRate;
  const overallSubmissionSplit = useMemo(
    () => mode === "live"
      ? metrics.submissionSplit
      : hasLivePublicStats && Array.isArray(publicStats.submissionSplit)
        ? publicStats.submissionSplit
        : metrics.submissionSplit,
    [hasLivePublicStats, metrics.submissionSplit, mode, publicStats]
  );
  const overallMonthlyActivity = useMemo(
    () => mode === "live"
      ? metrics.monthlyActivity
      : hasLivePublicStats && Array.isArray(publicStats.monthlyActivity)
        ? publicStats.monthlyActivity
        : metrics.monthlyActivity,
    [hasLivePublicStats, metrics.monthlyActivity, mode, publicStats]
  );
  const overallGradedCount = mode === "live"
    ? gradedCount
    : hasLivePublicStats && typeof publicStats.gradedCount === "number"
      ? publicStats.gradedCount
      : gradedCount;
  const overallFormsResponses = mode === "live"
    ? metrics.formsResponses
    : hasLivePublicStats && typeof publicStats.formsResponsesCount === "number"
      ? publicStats.formsResponsesCount
      : metrics.formsResponses;
  const publishedAnnouncementsCount = mode === "live"
    ? publishedAnnouncementsAll.length
    : hasLivePublicStats && typeof publicStats.announcementsCount === "number"
      ? publicStats.announcementsCount
      : publishedAnnouncementsAll.length;
  const activeBatchesCount = mode === "live"
    ? batches.length
    : hasLivePublicStats && typeof publicStats.batchesCount === "number"
      ? publicStats.batchesCount
      : batches.length;
  const studentPortalItems = useMemo(
    () => [
      {
        num: "01",
        key: "dashboard",
        title: "Dashboard & Push Notifications",
        subtitle: "Class overview with instant header bell alerts",
        description: "Start every day with your All Cohorts progress ring, upcoming deadlines, open forms, and real-time push alerts in the header bell\u2014click any alert to jump straight to work.",
        points: [
          "Live KPI overview of pending, submitted, and graded work",
          "Header bell notifications with real-time push banners",
          "Direct click-through navigation to any new brief or notice"
        ],
        metricLabel: "Published Notices",
        metricValue: String(publishedAnnouncementsCount),
        icon: LayoutDashboard
      },
      {
        num: "02",
        key: "assignments",
        title: "Assignments & Project Submissions",
        subtitle: "Structured briefs, GitHub URLs & version tracking",
        description: "Read weekly project briefs published by your class instructor, track closing dates clearly, and submit your project title, summary, GitHub repository link, and live website URL.",
        points: [
          "Clear Start, Last Date & Presentation milestone dates",
          "4-field submission workflow with GitHub & Live Website URL",
          "Preserved version history across every resubmission"
        ],
        metricLabel: "Active Assignments",
        metricValue: String(activeAssignmentsCount),
        icon: ClipboardList
      },
      {
        num: "03",
        key: "forms",
        title: "Campus Forms & Surveys",
        subtitle: "Project proposals, feedback & intake sheets",
        description: "Fill All Cohorts surveys, project proposal registrations, and check-in forms inside your Student Portal or from any shareable direct form link.",
        points: [
          "Crisp Google-Form-style questions with instant validation",
          "Multiple choice, rating scales, dropdowns & file links",
          "Automatic completion status linked to your Roll Number"
        ],
        metricLabel: "Open Class Forms",
        metricValue: String(publishedForms.length),
        icon: FileText
      },
      {
        num: "04",
        key: "results",
        title: "Results, Grades & Feedback",
        subtitle: "Transparent marks & coaching from your instructors",
        description: "Review every evaluated project with your exact marks, approval status, average score percentage, and written engineering feedback from your instructor.",
        points: [
          "Live score summaries, graded count & average percentage",
          "Clear Approved, Reviewed, or Revision Required badges",
          "Complete evaluation history preserved across All Cohorts"
        ],
        metricLabel: "Evaluated Work",
        metricValue: String(overallGradedCount),
        icon: Award
      },
      {
        num: "05",
        key: "profile",
        title: "Verified Student Profile & All Cohorts ID",
        subtitle: "Official class registration and contact record",
        description: "Maintain your verified All Cohorts profile including SMIT Roll Number, father name, WhatsApp contact, profile photo, and completion progress.",
        points: [
          "Guided onboarding verification on first student sign-in",
          "Protected student ID, batch assignment & email identity",
          "Self-service profile photo & contact updates anytime"
        ],
        metricLabel: "Registered Learners",
        metricValue: String(totalStudentsCount),
        icon: IdCard
      }
    ],
    [
      activeAssignmentsCount,
      overallGradedCount,
      publishedAnnouncementsCount,
      publishedForms.length,
      totalStudentsCount
    ]
  );
  const selectedModule = studentPortalItems[activeModuleIndex];
  const liveTelemetry = useMemo(
    () => [
      {
        value: totalStudentsCount,
        suffix: "",
        label: "Registered Students",
        detail: activeBatchesCount > 1 ? `Across ${activeBatchesCount} active batches` : `Active roster in ${batchName}`
      },
      {
        value: totalSubmissionsCount,
        suffix: "",
        label: "Total Submissions",
        detail: "Projects & revisions logged"
      },
      {
        value: activeAssignmentsCount,
        suffix: "",
        label: "Active Assignments",
        detail: activeBatchesCount > 1 ? "Published across all batches" : `Assigned by ${instructorName}`
      },
      {
        value: overallSubmissionRate,
        suffix: "%",
        label: "Submission Rate",
        detail: "Across published work"
      }
    ],
    [
      activeAssignmentsCount,
      activeBatchesCount,
      batchName,
      instructorName,
      overallSubmissionRate,
      totalStudentsCount,
      totalSubmissionsCount
    ]
  );
  useEffect(() => {
    const onScroll = () => {
      setScrolledHeader(window.scrollY > 36);
      const sectionIds = ["home", "portals", "features", "updates", "faculty"];
      let current = "#home";
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) current = `#${id}`;
        }
      }
      setActiveNavHref(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (mobileMenuOpen) {
      setMobileDrawerRendered(true);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const onKey = (e) => {
        if (e.key === "Escape") setMobileMenuOpen(false);
      };
      window.addEventListener("keydown", onKey);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener("keydown", onKey);
      };
    }
    if (!mobileDrawerRendered) return;
    const timer = window.setTimeout(() => setMobileDrawerRendered(false), 220);
    return () => window.clearTimeout(timer);
  }, [mobileMenuOpen, mobileDrawerRendered]);
  useLayoutEffect(() => {
    const prefersReduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".hero-stagger", {
        y: 10,
        duration: 0.35,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform"
      });
      gsap.from(".live-activity-bar", {
        scaleY: 0,
        transformOrigin: "bottom center",
        duration: 0.4,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: ".live-activity-chart",
          start: "top 92%",
          once: true
        }
      });
    }, rootRef);
    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 80);
    return () => {
      window.clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, []);
  useEffect(() => {
    if (!hasSwitchedModuleRef.current) {
      hasSwitchedModuleRef.current = true;
      return;
    }
    const prefersReduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !modulePreviewRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        modulePreviewRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.34, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }, modulePreviewRef);
    return () => ctx.revert();
  }, [activeModuleIndex]);
  const handleNavClick = (href) => {
    setMobileMenuOpen(false);
    const el = document.querySelector(href);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  const maxMonthlyCount = useMemo(
    () => Math.max(1, ...overallMonthlyActivity.map((m) => m.submissions + m.assignments)),
    [overallMonthlyActivity]
  );
  const totalSplitCount = useMemo(
    () => Math.max(1, overallSubmissionSplit.reduce((acc, s) => acc + s.value, 0)),
    [overallSubmissionSplit]
  );
  return <div
    ref={rootRef}
    className="min-h-screen bg-[#FFFFFF] text-[#0F274A] selection:bg-[#2563EB]/20 selection:text-[#0F274A]"
  >
      {
    /* Top Bar — Floating Crisp White Header matching Reference */
  }
      <header
    className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${scrolledHeader ? "bg-white/95 backdrop-blur-md border-b border-[#DCE7F7] shadow-[0_4px_20px_rgba(15,39,74,0.06)] py-0" : "pt-3 sm:pt-4 px-3 sm:px-6 lg:px-8"}`}
  >
        <div
    className={`max-w-7xl mx-auto flex items-center justify-between gap-6 transition-all duration-300 ${scrolledHeader ? "h-16 px-5 sm:px-8" : "h-14 sm:h-[60px] px-4 sm:px-6 bg-white/92 backdrop-blur-xl rounded-2xl border border-[#DCEBFF] shadow-[0_10px_32px_rgba(0,91,255,0.09)]"}`}
  >
          <a
    href="#home"
    onClick={(e) => {
      e.preventDefault();
      handleNavClick("#home");
    }}
    className="shrink-0 focus:outline-none flex items-center gap-2.5"
  >
            <div className="w-9 h-9 rounded-xl bg-[#0066FF] flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(0,102,255,0.28)]">
              <GraduationCap className="w-5 h-5 text-white" strokeWidth={2.1} />
            </div>
            <span className="font-display text-[18px] font-bold tracking-tight whitespace-nowrap text-[#0B1F47]">
              SMIT<span className="text-[#0066FF]">Edu</span>
            </span>
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 lg:gap-9">
            {NAV_LINKS.map((link) => {
    const isActive = activeNavHref === link.href;
    return <a
      key={link.href}
      href={link.href}
      onClick={(e) => {
        e.preventDefault();
        setActiveNavHref(link.href);
        handleNavClick(link.href);
      }}
      className={`relative text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0 py-1 ${isActive ? "text-[#0066FF]" : "text-[#1E3557] hover:text-[#0066FF]"}`}
    >
                {link.label}
                <span aria-hidden="true" className={`absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#0066FF] transition-all duration-300 ${isActive ? "opacity-100 scale-x-100" : "opacity-0 scale-x-0"}`} />
              </a>;
  })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
    type="button"
    onClick={onOpenSignIn}
    className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold rounded-xl text-white bg-[#0066FF] hover:bg-[#0052D6] shadow-[0_8px_18px_rgba(0,102,255,0.26)] transition-all hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer"
  >
              <User className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
    type="button"
    onClick={() => setMobileMenuOpen((prev) => !prev)}
    aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
    aria-expanded={mobileMenuOpen}
    className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#DCE7F7] text-[#0F274A] bg-[#F5F9FF] hover:bg-[#EBF3FF] transition-colors cursor-pointer"
  >
              {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-In Side Drawer (NO Admin button — Student Portal only) */}
      {mobileDrawerRendered && <div
    role="dialog"
    aria-modal="true"
    aria-label="Mobile navigation"
    className="md:hidden fixed inset-0 z-50 flex justify-end"
  >
          <div
    onClick={() => setMobileMenuOpen(false)}
    className={`fixed inset-0 bg-[#08142B]/40 backdrop-blur-sm ${mobileMenuOpen ? "smit-more-backdrop-in" : "smit-more-backdrop-out"}`}
  />
          <aside
    className={`relative z-10 h-full w-[min(82vw,320px)] bg-white/95 backdrop-blur-2xl border-l border-[#DCE7F7] shadow-[-16px_0_48px_rgba(15,39,74,0.18)] flex flex-col ${mobileMenuOpen ? "smit-drawer-in" : "smit-drawer-out"}`}
  >
            <div className="h-16 px-5 border-b border-[#E5EEFA] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#0066FF] flex items-center justify-center shadow-[0_6px_14px_rgba(0,102,255,0.28)]">
                  <GraduationCap className="w-4.5 h-4.5 text-white" />
                </div>
                <span className="font-display text-[17px] font-bold tracking-tight text-[#0B1F47]">
                  SMIT<span className="text-[#0066FF]">Edu</span>
                </span>
              </div>
              <button
    type="button"
    onClick={() => setMobileMenuOpen(false)}
    aria-label="Close navigation menu"
    className="w-9 h-9 rounded-xl border border-[#DCE7F7] bg-[#F5F9FF] hover:bg-[#EBF3FF] flex items-center justify-center text-[#0F274A] cursor-pointer"
  >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-1.5" aria-label="Mobile menu links">
              <p className="px-3 pb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#6B82A3]">
                Explore Portal
              </p>
              {NAV_LINKS.map((link) => {
    const isActive = activeNavHref === link.href;
    return <a
      key={link.href}
      href={link.href}
      onClick={(e) => {
        e.preventDefault();
        setActiveNavHref(link.href);
        handleNavClick(link.href);
      }}
      className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors ${isActive ? "bg-[#EFF6FF] text-[#0066FF] border border-[#BFDBFE]" : "text-[#0F274A] hover:bg-[#F5F9FF] border border-transparent"}`}
    >
                  <span>{link.label}</span>
                  <ArrowRight className={`w-4 h-4 ${isActive ? "text-[#0066FF]" : "text-[#94A3B8]"}`} />
                </a>;
  })}
            </nav>

            <div className="p-4 border-t border-[#E5EEFA] bg-[#F8FBFF]">
              <button
    type="button"
    onClick={() => {
      setMobileMenuOpen(false);
      onOpenSignIn();
    }}
    className="w-full flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-[#0066FF] hover:bg-[#0052D6] rounded-xl shadow-[0_10px_22px_rgba(0,102,255,0.28)] transition-colors cursor-pointer"
  >
                <BookOpen className="w-4 h-4" />
                <span>Student Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="mt-3 text-center text-[11px] text-[#6B82A3]">
                Saylani Mass IT Training · Student Hub
              </p>
            </div>
          </aside>
        </div>}

      {
    /* Hero Section — Bright Airy Sky-Blue & Crisp White Campus Identity */
  }
      <section
    id="home"
    className="relative min-h-[640px] lg:min-h-[710px] flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#EBF5FF] via-[#F4F9FF] to-[#E0EEFF] text-[#0B1F47]"
  >
        {/* Subtle decorative arc & dot accents matching reference composition */}
        <div
    aria-hidden="true"
    className="pointer-events-none hidden lg:block absolute -top-20 right-[12%] w-[460px] h-[460px] rounded-full border-[38px] border-[#0066FF]/[0.07]"
  />
        <div
    aria-hidden="true"
    className="pointer-events-none hidden lg:grid grid-cols-6 gap-2.5 absolute top-28 right-8 opacity-45"
  >
          {Array.from({ length: 18 }).map((_, idx) => <span key={idx} className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]/60" />)}
        </div>

        {/* Mobile Full-Bleed Campus Background Image with Sky-Blue Legibility Wash */}
        <div
    aria-hidden="true"
    className="md:hidden pointer-events-none absolute inset-0 overflow-hidden"
  >
          <img
    src={heroCampusBright}
    alt="SMIT Edu students collaborating with a laptop in front of a bright modern campus building"
    loading="eager"
    decoding="async"
    fetchPriority="high"
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover object-[70%_18%] opacity-75"
  />
          <div className="absolute inset-0 bg-gradient-to-b from-[#EAF5FF]/92 via-[#F2F8FF]/78 to-[#E2F0FF]/72" />
          <div className="absolute inset-0 bg-gradient-to-tr from-[#EBF5FF]/85 via-[#F4F9FF]/45 to-transparent" />
        </div>

        {/* Blended Campus Background Image on the Right (Desktop & Tablet) */}
        <div
    aria-hidden="true"
    className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-[56%] lg:w-[53%] xl:w-[52%] overflow-hidden"
    style={{
      WebkitMaskImage: "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.08) 12%, rgba(0,0,0,0.45) 26%, rgba(0,0,0,0.88) 40%, black 54%)",
      maskImage: "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.08) 12%, rgba(0,0,0,0.45) 26%, rgba(0,0,0,0.88) 40%, black 54%)"
    }}
  >
          <img
    src={heroCampusBright}
    alt="SMIT Edu students collaborating with a laptop in front of a bright modern campus building"
    loading="eager"
    decoding="async"
    fetchPriority="high"
    referrerPolicy="no-referrer"
    className="hero-bg-img w-full h-full object-cover object-[center_28%]"
  />
          <div className="absolute inset-0 bg-gradient-to-t from-[#E8F3FF]/60 via-transparent to-[#EBF5FF]/45" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#EEF6FF]/35 via-transparent to-transparent" />
        </div>

        {/* Soft tablet legibility wash */}
        <div className="hidden md:block lg:hidden pointer-events-none absolute inset-0 bg-gradient-to-r from-[#EAF5FF] via-[#F0F7FF]/88 to-[#E8F3FF]/20" />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 pt-28 sm:pt-32 lg:pt-36 pb-16 sm:pb-20 lg:pb-24 flex-1 flex flex-col justify-center">
          <div className="max-w-xl lg:max-w-[590px]">
            <div className="hero-stagger inline-flex items-center gap-2 text-[10px] sm:text-[11.5px] font-semibold uppercase tracking-[0.09em] sm:tracking-[0.12em] leading-snug text-[#005CE6] px-3 py-1.5 sm:py-1 rounded-full bg-[#D8ECFF]/80 border border-[#BFDBFE]/75 max-w-full">
              <span className="inline-block w-4 sm:w-5 h-[1.5px] bg-[#0066FF] rounded-full shrink-0" />
              <span className="text-balance">Saylani Mass IT Training · {batchName} · {instructorName}</span>
            </div>

            <h1
    className="hero-stagger mt-5 font-display font-bold tracking-[-0.03em] leading-[1.05] text-[#0A162E] text-balance"
    style={{ fontSize: "clamp(2.45rem, 4.7vw, 4.05rem)" }}
  >
              Build Real Software Inside the{" "}
              <span className="font-serif-editorial italic font-normal text-[#0066FF]">
                All Cohorts Academic Portal.
              </span>
            </h1>

            <p className="hero-stagger mt-5 text-[15.5px] sm:text-[16.5px] leading-[1.68] text-[#2B4366] max-w-[540px]">
              The official digital classroom for <strong className="font-semibold text-[#0B1F47]">{batchName}</strong>, guided by <strong className="font-semibold text-[#0B1F47]">{instructorName}</strong>. View assignments, submit GitHub &amp; live project links, fill class forms, receive push alerts, and track results in one unified academic workspace.
            </p>

            <div className="hero-stagger mt-8 flex flex-wrap items-center gap-3.5">
              <button
    type="button"
    onClick={onOpenSignIn}
    className="inline-flex items-center gap-2 px-6 py-3.5 text-[14px] font-semibold text-white bg-[#0066FF] hover:bg-[#0052D6] rounded-xl transition-colors shadow-[0_12px_28px_rgba(0,102,255,0.28)] cursor-pointer whitespace-nowrap"
  >
                <BookOpen className="w-4 h-4" />
                Open Student Portal
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
    href="#portals"
    onClick={(e) => {
      e.preventDefault();
      handleNavClick("#portals");
    }}
    className="inline-flex items-center gap-2 px-6 py-3.5 text-[14px] font-semibold text-[#0B1F47] border border-[#9CC5FF] bg-white/90 hover:bg-white rounded-xl transition-colors whitespace-nowrap"
  >
                <Rocket className="w-4 h-4 text-[#0066FF]" />
                Explore Student Portal
              </a>
            </div>
          </div>

          {/* 4 Quiet Feature Highlights matching Reference Bottom Strip */}
          <div className="hero-stagger mt-9 pt-6 border-t border-[#C8DFFF]/80 max-w-2xl lg:max-w-[700px] grid grid-cols-2 sm:flex sm:flex-nowrap sm:items-center gap-y-4 gap-x-4 sm:gap-0">
            {[
    { label: "Live Projects", icon: Code2 },
    { label: "Instant Alerts", icon: Bell },
    { label: "Track Progress", icon: BarChart3 },
    { label: "Expert Instructors", icon: Users }
  ].map((item, idx) => {
    const Icon = item.icon;
    return <div key={item.label} className="flex items-center sm:shrink-0">
                  {idx > 0 && <span aria-hidden="true" className="hidden sm:block w-px h-7 bg-[#C8DFFF] mx-4 lg:mx-5 shrink-0" />}
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-[#E4F0FF] text-[#0066FF] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-[12.5px] font-semibold text-[#173055] whitespace-nowrap">
                      {item.label}
                    </span>
                  </div>
                </div>;
  })}
          </div>
        </div>

        {/* Soft Blue & White Wave Transition at Hero Bottom */}
        <svg
    aria-hidden="true"
    viewBox="0 0 1440 120"
    preserveAspectRatio="none"
    className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-16 sm:h-24 z-10"
  >
          <path
    d="M0,96 C260,120 520,56 860,72 C1140,86 1320,30 1440,18 L1440,120 L0,120 Z"
    fill="rgba(0,102,255,0.14)"
  />
          <path
    d="M0,106 C320,122 680,76 1020,84 C1210,88 1360,52 1440,42 L1440,120 L0,120 Z"
    fill="#FFFFFF"
  />
        </svg>
      </section>

      {
    /* Live Telemetry Strip — White & Royal Blue */
  }
      <section aria-label="Live All Cohorts portal numbers" className="relative z-20 max-w-7xl mx-auto px-5 sm:px-8 -mt-6 sm:-mt-8">
        <div className="bg-white rounded-2xl border border-[#DCE7F7] shadow-[0_16px_44px_rgba(29,78,216,0.10)] overflow-hidden">
          <div className="px-6 sm:px-8 py-3 bg-[#EFF6FF] border-b border-[#DCE7F7] flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono text-[#476285]">
            <span className="uppercase tracking-[0.12em] text-[#1D4ED8] font-semibold">
              {batchName} · Live Portal Figures
            </span>
            <span>
              {dbConnected ? "Synced live from Admin Portal" : "Preview sample figures"}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-[#E5EEFA]">
            {liveTelemetry.map((stat, idx) => <div
    key={stat.label}
    className={`px-6 sm:px-8 py-6 sm:py-7 ${idx % 2 === 1 ? "border-l border-[#E5EEFA]" : ""} ${idx >= 2 ? "lg:border-l lg:border-[#E5EEFA]" : ""}`}
  >
                <div
    data-target={stat.value}
    data-suffix={stat.suffix}
    className="live-counter font-display font-bold text-[36px] sm:text-[42px] leading-none tracking-tight text-[#0F274A] tabular-nums"
  >
                  {stat.value}
                  {stat.suffix}
                </div>
                <div className="mt-2.5 text-[14px] font-bold text-[#0F274A]">{stat.label}</div>
                <div className="mt-0.5 text-[12px] text-[#526F99]">{stat.detail}</div>
              </div>)}
          </div>
        </div>
      </section>

      {
    /* About All Cohorts & your instructor — Educationist of the Year 2026 */
  }
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="gsap-reveal grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden bg-white border border-[#DCE7F7] p-3 shadow-[0_12px_36px_rgba(15,39,74,0.06)]">
              <div className="aspect-[3/2] w-full overflow-hidden rounded-xl bg-[#0B1628]">
                <img
    src={SIR_TATHEER_AWARD_IMAGE}
    alt="Syed Tatheer Hussain receiving the Educationist of the Year award at Connected Pakistan Awards 2026"
    loading="lazy"
    decoding="async"
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover object-top"
  />
              </div>
              <div className="px-2 pt-4 pb-2 flex items-center gap-3.5">
                <Avatar src={TEACHER_AVATAR_IMAGE} name={instructorName} size="lg" />
                <div className="min-w-0">
                  <div className="font-display text-[15px] font-bold text-[#0F274A] truncate">
                    Syed Tatheer Hussain ({instructorName})
                  </div>
                  <div className="text-[12.5px] text-[#526F99]">
                    Educationist of the Year 2026 · {batchName} Instructor
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
              About This Class Portal
            </p>
            <h2
    className="mt-3 font-display font-bold tracking-[-0.025em] leading-[1.12] text-[#0F274A] text-balance"
    style={{ fontSize: "clamp(1.9rem, 3.1vw, 2.6rem)" }}
  >
              One disciplined home for every task, form, and{" "}
              <span className="font-serif-editorial italic font-normal text-[#1D4ED8]">
                student milestone.
              </span>
            </h2>
            <p className="mt-5 font-serif-editorial text-[19px] sm:text-[21px] leading-[1.58] text-[#1E3A6B]">
              “This portal was built specifically for our All Cohorts students so nobody misses an assignment brief, deadline alert, class form, or evaluation grade—and every learner tracks real progress clearly.”
            </p>
            <p className="mt-4 text-[14.5px] leading-[1.7] text-[#476285] max-w-2xl">
              Every project upload, rubric score, announcement, and survey inside {batchName} stays secured under {instructorName}’s schedule so students spend their energy engineering real software.
            </p>

            <div className="mt-8 pt-6 border-t border-[#DCE7F7] grid grid-cols-2 sm:grid-cols-4 gap-5 text-[13px]">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#526F99]">Class</div>
                <div className="mt-1 font-bold text-[#0F274A]">{batchName}</div>
              </div>
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#526F99]">Instructor</div>
                <div className="mt-1 font-bold text-[#0F274A]">{instructorName}</div>
              </div>
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#526F99]">Academic Term</div>
                <div className="mt-1 font-bold text-[#0F274A]">{academicTerm}</div>
              </div>
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#526F99]">Registered</div>
                <div className="mt-1 font-bold text-[#1D4ED8] tabular-nums">{totalStudentsCount} Students</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {
    /* STUDENT PORTAL DIRECTORY — 5 Clean Blue & White Interactive Tabs */
  }
      <section id="portals" className="border-t border-[#DCE7F7] bg-[#F4F7FC] scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-18 lg:py-24">
          <div className="gsap-reveal flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[#DCE7F7]">
            <div className="max-w-2xl">
              <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
                Student Portal Directory · {batchName}
              </p>
              <h2
    className="mt-2.5 font-display font-bold tracking-[-0.025em] leading-[1.12] text-[#0F274A] text-balance"
    style={{ fontSize: "clamp(1.9rem, 3.1vw, 2.6rem)" }}
  >
                Five focused workspaces,{" "}
                <span className="font-serif-editorial italic font-normal text-[#1D4ED8]">
                  zero clutter.
                </span>
              </h2>
            </div>

            <button
    type="button"
    onClick={onOpenSignIn}
    className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors self-start lg:self-auto shrink-0 cursor-pointer shadow-xs"
  >
              Sign In to Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {
    /* Left: 5 Numbered Student Portal Tabs (Dashboard, Assignments, Forms, Results, Profile) */
  }
            <div
    role="tablist"
    aria-label="Student Portal sections"
    className="lg:col-span-6 divide-y divide-[#DCE7F7] border border-[#DCE7F7] rounded-2xl overflow-hidden bg-white shadow-xs"
  >
              {studentPortalItems.map((item, idx) => {
    const isSelected = idx === activeModuleIndex;
    const Icon = item.icon;
    return <button
      key={item.key}
      role="tab"
      type="button"
      aria-selected={isSelected}
      onClick={() => setActiveModuleIndex(idx)}
      className={`w-full text-left px-5 py-5 flex items-center justify-between gap-4 transition-all duration-200 cursor-pointer ${isSelected ? "bg-[#1D4ED8] text-white" : "bg-white hover:bg-[#EFF6FF] text-[#0F274A]"}`}
    >
                    <div className="flex items-center gap-4 min-w-0">
                      <span
      className={`font-mono text-[13px] font-semibold tabular-nums shrink-0 ${isSelected ? "text-[#BFDBFE]" : "text-[#1D4ED8]"}`}
    >
                        {item.num}.
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-[16px] font-bold tracking-tight truncate">
                          {item.title}
                        </div>
                        <div
      className={`mt-0.5 text-[12.5px] truncate ${isSelected ? "text-white/80" : "text-[#526F99]"}`}
    >
                          {item.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Icon
      className={`w-4 h-4 hidden sm:block ${isSelected ? "text-[#BFDBFE]" : "text-[#526F99]"}`}
    />
                      <ArrowRight
      className={`w-4 h-4 transition-transform ${isSelected ? "text-white translate-x-0.5" : "text-[#93C5FD]"}`}
    />
                    </div>
                  </button>;
  })}
            </div>

            {
    /* Right: Live Preview Card */
  }
            <div className="lg:col-span-6 lg:sticky lg:top-24">
              <div
    ref={modulePreviewRef}
    className="rounded-2xl overflow-hidden bg-white border border-[#DCE7F7] shadow-md shadow-[#1D4ED8]/8"
  >
                <PortalStepPreview
    stepKey={selectedModule.key}
    batchName={batchName}
    instructorName={instructorName}
    students={students}
    publishedAssignments={publishedAssignments}
    submissions={submissions}
    publishedForms={publishedForms}
    submissionRate={overallSubmissionRate}
    assignmentsCount={activeAssignmentsCount}
    submissionsCount={totalSubmissionsCount}
    gradedCount={overallGradedCount}
  />

                <div className="p-6 sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
                        Step {selectedModule.num} · Student Portal
                      </span>
                      <h3 className="mt-1 font-display text-[21px] font-bold tracking-tight text-[#0F274A] leading-snug">
                        {selectedModule.title}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display text-[26px] font-bold leading-none text-[#1D4ED8] tabular-nums">
                        {selectedModule.metricValue}
                      </div>
                      <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#526F99]">
                        {selectedModule.metricLabel}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-[14.5px] leading-[1.68] text-[#476285]">
                    {selectedModule.description}
                  </p>

                  <ul className="mt-5 space-y-2.5">
                    {selectedModule.points.map((pt) => <li key={pt} className="flex items-start gap-2.5 text-[13.5px] text-[#0F274A]">
                        <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
                        <span>{pt}</span>
                      </li>)}
                  </ul>

                  <div className="mt-6 pt-5 border-t border-[#E5EEFA] flex flex-wrap items-center justify-between gap-3">
                    <button
    type="button"
    onClick={onOpenSignIn}
    className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
  >
                      Open Student Portal
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-[11.5px] text-[#526F99]">
                      Exclusive to {batchName}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {
    /* Deep Sapphire Architectural Capabilities Band */
  }
      <section id="features" className="scroll-mt-20">
        <div className="bg-[#0F274A] text-white border-t border-[#1E3A6B]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-18 lg:pt-24 pb-14 lg:pb-18">
            <div className="gsap-reveal flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#93C5FD]">
                  Platform Capabilities · {batchName}
                </p>
                <h2
    className="mt-2.5 font-display font-bold tracking-[-0.025em] leading-[1.12] text-white text-balance"
    style={{ fontSize: "clamp(1.9rem, 3.1vw, 2.65rem)" }}
  >
                  Engineered for clarity, speed, and{" "}
                  <span className="font-serif-editorial italic font-normal text-[#DBEAFE]">
                    academic rigor.
                  </span>
                </h2>
              </div>
              <p className="text-[14.5px] leading-relaxed text-white/80 max-w-md">
                Every live panel below reads directly from All Cohorts assignments, student submissions, class forms, and demo showcases.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {
    /* 01 · Live Published Assignments */
  }
              <div className="gsap-reveal lg:col-span-7 rounded-2xl bg-white text-[#0F274A] border border-[#DCE7F7] overflow-hidden flex flex-col shadow-sm">
                <div className="px-6 py-5 border-b border-[#E5EEFA] flex items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-[11.5px] font-semibold text-[#1D4ED8]">
                      01 · ASSIGNMENTS &amp; SUBMISSIONS
                    </span>
                    <h3 className="mt-1 font-display text-[21px] font-bold tracking-tight">
                      Active All Cohorts Coursework
                    </h3>
                  </div>
                  <span className="font-mono text-[12px] text-[#526F99] shrink-0 tabular-nums">
                    {activeAssignmentsCount} published
                  </span>
                </div>

                <div className="divide-y divide-[#E5EEFA] flex-1">
                  {publishedAssignments.length === 0 ? <div className="px-6 py-10 text-sm text-[#526F99]">
                      No published assignments yet. Check back after {instructorName} posts the next brief.
                    </div> : publishedAssignments.slice(0, 4).map((asgn) => {
    const subCount = typeof asgn.submissionCount === "number"
      ? asgn.submissionCount
      : submissions.filter((s) => s.assignmentId === asgn.id).length;
    const assignedTarget = typeof asgn.assignedCount === "number"
      ? asgn.assignedCount
      : totalStudentsCount;
    return <div
      key={asgn.id}
      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FBFF] transition-colors"
    >
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-semibold text-[#0F274A] truncate">
                              {asgn.title}
                            </p>
                            <p className="mt-0.5 font-mono text-[11.5px] text-[#526F99]">
                              Due {formatShortDate(asgn.deadlineAt)} · {asgn.maxMarks} marks · {asgn.projectType}
                            </p>
                          </div>
                          <span className="font-mono text-[12px] font-semibold text-[#1D4ED8] tabular-nums shrink-0">
                            {subCount} / {assignedTarget} submitted
                          </span>
                        </div>;
  })}
                </div>

                <div className="px-6 py-3.5 bg-[#F8FBFF] border-t border-[#E5EEFA] flex items-center justify-between">
                  <span className="text-[12px] text-[#526F99]">
                    Supports GitHub URLs, live demos &amp; revisions
                  </span>
                  <button
    type="button"
    onClick={onOpenSignIn}
    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
  >
                    View all
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {
    /* 02 · Live Cohort Submission Analytics */
  }
              <div className="gsap-reveal lg:col-span-5 rounded-2xl bg-white text-[#0F274A] border border-[#DCE7F7] p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <span className="font-mono text-[11.5px] font-semibold text-[#1D4ED8]">
                    02 · REAL COHORT ANALYTICS
                  </span>
                  <div className="mt-2 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-[21px] font-bold tracking-tight">
                      Live Submission Pace
                    </h3>
                    <span className="font-display text-[28px] font-bold text-[#1D4ED8] tabular-nums">
                      {overallSubmissionRate}%
                    </span>
                  </div>

                  <div className="mt-4 h-2.5 w-full rounded-full overflow-hidden bg-[#EFF6FF] flex">
                    {overallSubmissionSplit.map((seg) => <div
    key={seg.name}
    title={`${seg.name}: ${seg.value}`}
    style={{
      width: `${seg.value / totalSplitCount * 100}%`,
      backgroundColor: seg.color
    }}
    className="h-full transition-all"
  />)}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] font-mono text-[#526F99]">
                    {overallSubmissionSplit.length === 0 ? <span>No submission timing data yet.</span> : overallSubmissionSplit.map((seg) => <span key={seg.name} className="inline-flex items-center gap-1.5 tabular-nums">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                        {seg.name}: {seg.value}
                      </span>)}
                  </div>
                </div>

                <div className="live-activity-chart mt-7 pt-5 border-t border-[#E5EEFA]">
                  {overallMonthlyActivity.length === 0 ? <div className="h-28 flex items-center justify-center text-xs font-mono text-[#526F99]">
                      No monthly activity recorded yet.
                    </div> : <div className="h-28 grid grid-cols-6 gap-2.5 items-end">
                    {overallMonthlyActivity.map((m) => {
    const totalH = Math.max(8, Math.round((m.submissions + m.assignments) / maxMonthlyCount * 100));
    const subH = Math.max(m.submissions > 0 ? 10 : 0, Math.round(m.submissions / maxMonthlyCount * 100));
    return <div key={m.month} className="flex flex-col items-center justify-end h-full">
                          <div className="w-full max-w-[30px] h-full flex items-end justify-center gap-1">
                            <div
      title={`${m.month}: ${m.assignments} assigned`}
      className="live-activity-bar w-2.5 rounded-t-xs bg-[#0F274A]"
      style={{ height: `${totalH}%` }}
    />
                            <div
      title={`${m.month}: ${m.submissions} submitted`}
      className="live-activity-bar w-2.5 rounded-t-xs bg-[#2563EB]"
      style={{ height: `${subH}%` }}
    />
                          </div>
                          <span className="mt-2 font-mono text-[10.5px] text-[#526F99]">
                            {m.month.slice(0, 3)}
                          </span>
                        </div>;
  })}
                  </div>}
                </div>
              </div>

              {
    /* 03 · Live Class Forms & Surveys */
  }
              <div className="gsap-reveal lg:col-span-5 rounded-2xl bg-[#163670] border border-[#2C5299] p-6 flex flex-col justify-between text-white">
                <div>
                  <span className="font-mono text-[11.5px] font-semibold text-[#93C5FD]">
                    03 · CLASS FORMS &amp; SURVEYS
                  </span>
                  <h3 className="mt-2 font-display text-[21px] font-bold tracking-tight">
                    Open {batchName} Forms
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-white/80">
                    Submit project proposals, feedback surveys, and cohort check-ins using instant shareable URLs.
                  </p>

                  <div className="mt-5 space-y-2.5">
                    {publishedForms.length === 0 ? <p className="text-xs text-white/70">No open forms right now.</p> : publishedForms.map((form) => {
    const respCount = typeof form.responseCount === "number"
      ? form.responseCount
      : formResponses.filter((r) => r.formId === form.id).length;
    const questionCount = Array.isArray(form.questions) ? form.questions.length : 0;
    return <button
      key={form.id}
      type="button"
      onClick={() => onOpenShareForm(form.id)}
      className="w-full text-left p-4 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 transition-colors flex items-center justify-between gap-3 cursor-pointer"
    >
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-semibold text-white truncate">
                                {form.title}
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] text-[#BFDBFE] tabular-nums">
                                {questionCount} {questionCount === 1 ? "item" : "items"} · {respCount}{" "}
                                {respCount === 1 ? "response" : "responses"}
                              </div>
                            </div>
                            <ArrowUpRight className="w-4 h-4 text-[#93C5FD] shrink-0" />
                          </button>;
  })}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/15 text-[12px] text-[#BFDBFE] font-mono flex items-center justify-between">
                  <span>{overallFormsResponses} total responses recorded</span>
                  <Download className="w-3.5 h-3.5" />
                </div>
              </div>

              {
    /* 04 · Project Demo Showcase */
  }
              <div className="gsap-reveal lg:col-span-7 rounded-2xl overflow-hidden bg-white text-[#0F274A] border border-[#DCE7F7] grid grid-cols-1 md:grid-cols-12 shadow-sm">
                <div className="md:col-span-6 relative min-h-[220px] bg-[#0F274A]">
                  <img
    src={PRESENTATION_HALL_IMAGE}
    alt="SMIT Edu bright blue and white auditorium for All Cohorts capstone project demos"
    loading="lazy"
    decoding="async"
    referrerPolicy="no-referrer"
    className="absolute inset-0 w-full h-full object-cover object-center"
  />
                </div>
                <div className="md:col-span-6 p-6 flex flex-col justify-between">
                  <div>
                    <span className="font-mono text-[11.5px] font-semibold text-[#1D4ED8]">
                      04 · PROJECT DEMO SHOWCASE
                    </span>
                    <h3 className="mt-2 font-display text-[21px] font-bold tracking-tight">
                      Live Capstone Reviews
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#476285]">
                      Weekly architecture walkthroughs, live deployments, and personalized feedback led by {instructorName}.
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#E5EEFA] space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0F274A]">
                      <span>Evaluated Submissions</span>
                      <span className="font-mono text-[#1D4ED8] tabular-nums">{overallGradedCount} Graded</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#526F99]">
                      <span>Instructor Rubric Marks</span>
                      <span className="font-mono">0–100 Points</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {
    /* Extra Built-In Platform Capabilities Row (05–08) */
  }
            <div className="gsap-reveal mt-10 pt-10 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {EXTRA_FEATURES.map((feat) => {
    const Icon = feat.icon;
    return <div key={feat.num} className="flex flex-col">
                    <div className="flex items-center justify-between text-[#93C5FD] mb-3">
                      <span className="font-mono text-[11.5px] font-semibold">{feat.num}.</span>
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-display text-[16px] font-bold text-white tracking-tight">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
                      {feat.detail}
                    </p>
                  </div>;
  })}
            </div>
          </div>
        </div>
      </section>

      {
    /* Official Notice Board */
  }
      <section id="updates" className="max-w-7xl mx-auto px-5 sm:px-8 py-18 lg:py-24 scroll-mt-20 bg-white">
        <div className="gsap-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#DCE7F7]">
          <div>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
              Official Notice Board
            </p>
            <h2
    className="mt-2.5 font-display font-bold tracking-[-0.025em] leading-[1.12] text-[#0F274A] text-balance"
    style={{ fontSize: "clamp(1.85rem, 3vw, 2.45rem)" }}
  >
              Latest updates from {batchName}.
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#526F99]">
            <Bell className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Posted by {instructorName} &amp; Academic Office
          </span>
        </div>

        <div
    className={`mt-10 grid grid-cols-1 gap-6 ${publishedAnnouncements.length === 2 ? "md:grid-cols-2" : publishedAnnouncements.length === 1 ? "md:grid-cols-1 max-w-2xl" : "md:grid-cols-3"}`}
  >
          {publishedAnnouncements.length === 0 ? <div className="md:col-span-3 p-8 rounded-2xl bg-[#F4F7FC] border border-[#DCE7F7] text-sm text-[#526F99]">
              No published announcements right now.
            </div> : publishedAnnouncements.map((ann) => <article
    key={ann.id}
    className="gsap-reveal rounded-2xl bg-[#F8FBFF] border border-[#DCE7F7] p-6 flex flex-col justify-between hover:border-[#2563EB]/60 transition-colors"
  >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-mono text-[#1D4ED8] uppercase tracking-[0.1em]">
                    <span>{ann.category}</span>
                    <span className="text-[#526F99]">
                      {ann.publishedAt ? formatShortDate(ann.publishedAt) : "Notice"}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-[17.5px] font-bold leading-snug text-[#0F274A]">
                    {ann.title}
                  </h3>
                  <p className="mt-2.5 text-[13.5px] leading-[1.64] text-[#476285]">
                    {ann.body}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#DCE7F7] text-[12px] font-semibold text-[#526F99]">
                  {ann.authorName} · {ann.batchName}
                </div>
              </article>)}
        </div>
      </section>

      {
    /* Connected Academic Workflow */
  }
      <section id="workflow" className="border-t border-[#DCE7F7] bg-[#EFF6FF] scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-18 lg:py-24">
          <div className="gsap-reveal max-w-xl">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
              Student Learning Cycle
            </p>
            <h2
    className="mt-2.5 font-display font-bold tracking-[-0.025em] leading-[1.12] text-[#0F274A] text-balance"
    style={{ fontSize: "clamp(1.85rem, 3vw, 2.45rem)" }}
  >
              How every {batchName} assignment moves forward.
            </h2>
          </div>

          <div className="mt-14 relative">
            <div className="hidden lg:block absolute top-[20px] left-0 right-0 h-px bg-[#BFDBFE]" />
            <div className="workflow-progress hidden lg:block absolute top-[20px] left-0 right-0 h-[2px] bg-[#1D4ED8]" />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
              {WORKFLOW_STEPS.map((step) => <div key={step.num} className="gsap-reveal relative">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white border border-[#93C5FD] font-mono text-[12px] font-bold text-[#1D4ED8] relative z-10 shadow-xs">
                    {step.num}
                  </div>
                  <h3 className="mt-5 font-display text-[19px] font-bold tracking-tight text-[#0F274A]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.64] text-[#476285]">
                    {step.description}
                  </p>
                </div>)}
            </div>
          </div>
        </div>
      </section>

      {
    /* Campus Lab & Student Voices — Uses Blue Coding Lab & Demo Showcase Assets */
  }
      <section id="campus" className="border-t border-[#DCE7F7] bg-white scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-18 lg:py-24">
          <div className="gsap-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[#DCE7F7]">
            <div>
              <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
                Campus &amp; Class Voices
              </p>
              <h2
    className="mt-2.5 font-display font-bold tracking-[-0.025em] leading-[1.12] text-[#0F274A] text-balance"
    style={{ fontSize: "clamp(1.85rem, 3vw, 2.45rem)" }}
  >
                Built for serious builders in {batchName}.
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#476285]">
              <Users className="w-4 h-4 text-[#1D4ED8]" />
              <span className="tabular-nums">{totalStudentsCount} registered learners</span>
            </div>
          </div>

          <div className="gsap-reveal mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            <figure className="rounded-2xl overflow-hidden bg-[#F4F7FC] border border-[#DCE7F7]">
              <div className="aspect-[4/3] w-full overflow-hidden">
                <img
    src={STUDENT_LAB_IMAGE}
    alt="All Cohorts students coding together inside the bright blue and white SMIT computer lab"
    loading="lazy"
    decoding="async"
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover object-center"
  />
              </div>
              <figcaption className="px-5 py-3.5 text-[12.5px] font-medium text-[#476285] border-t border-[#DCE7F7]">
                Engineering Lab · Guided sprint reviews with {instructorName}
              </figcaption>
            </figure>

            <figure className="rounded-2xl overflow-hidden bg-[#F4F7FC] border border-[#DCE7F7]">
              <div className="aspect-[4/3] w-full overflow-hidden">
                <img
    src={PRESENTATION_HALL_IMAGE}
    alt="SMIT Edu auditorium prepared for All Cohorts capstone demos in white and blue"
    loading="lazy"
    decoding="async"
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover object-center"
  />
              </div>
              <figcaption className="px-5 py-3.5 text-[12.5px] font-medium text-[#476285] border-t border-[#DCE7F7]">
                Project Showcase Hall · Saylani Mass IT Training
              </figcaption>
            </figure>
          </div>

          <div className="mt-16 pt-12 border-t border-[#DCE7F7] grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
            {STUDENT_VOICES.map((voice) => <blockquote key={voice.name} className="gsap-reveal flex flex-col justify-between">
                <p className="font-serif-editorial text-[17.5px] leading-[1.6] text-[#1E3A6B]">
                  “{voice.quote}”
                </p>
                <footer className="mt-6 flex items-center gap-3">
                  <Avatar src={voice.avatar} name={voice.name} size="md" />
                  <div>
                    <div className="text-[13.5px] font-bold text-[#0F274A]">{voice.name}</div>
                    <div className="text-[12px] text-[#526F99]">{voice.role}</div>
                  </div>
                </footer>
              </blockquote>)}
          </div>
        </div>
      </section>

      {
    /* Faculty Section */
  }
      <section id="faculty" className="border-t border-[#DCE7F7] bg-[#F4F7FC] scroll-mt-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-18 lg:py-24">
          <div className="gsap-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[#DCE7F7]">
            <div>
              <p className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#1D4ED8] font-semibold">
                All Cohorts Leadership &amp; Faculty
              </p>
              <h2
    className="mt-2.5 font-display font-bold tracking-[-0.025em] leading-[1.12] text-[#0F274A] text-balance"
    style={{ fontSize: "clamp(1.85rem, 3vw, 2.5rem)" }}
  >
                Meet the educators guiding{" "}
                <span className="font-serif-editorial italic font-normal text-[#1D4ED8]">
                  All Cohorts.
                </span>
              </h2>
            </div>
            <p className="text-[13.5px] text-[#476285] max-w-xs">
              Dedicated technical instruction and class management supporting every learner through graduation.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8">
            {FACULTY_MEMBERS.map((member) => <article
    key={member.name}
    className="gsap-reveal rounded-2xl bg-white border border-[#DCE7F7] overflow-hidden grid grid-cols-1 sm:grid-cols-12 shadow-xs"
  >
                <div className="sm:col-span-5 aspect-square sm:aspect-auto relative bg-[#EFF6FF] overflow-hidden">
                  {member.image ? <img
    src={member.image}
    alt={`${member.name} \u2014 ${member.role}`}
    loading="lazy"
    decoding="async"
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover object-top"
  /> : <div
    role="img"
    aria-label={`${member.name} \u2014 ${member.role}`}
    className="w-full h-full min-h-[220px] flex flex-col items-center justify-center bg-gradient-to-br from-[#0052F5] via-[#1D4ED8] to-[#0F274A] text-white select-none p-6 text-center"
  >
    <div className="w-20 h-20 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center font-display text-2xl font-bold tracking-tight shadow-lg backdrop-blur-sm">
      {member.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}
    </div>
    <span className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/80">
      {member.role}
    </span>
  </div>}
                </div>
                <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#1D4ED8] font-semibold">
                      {member.role}
                    </div>
                    <h3 className="mt-2 font-display text-[22px] font-bold tracking-tight text-[#0F274A]">
                      {member.name}
                    </h3>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#526F99]">{member.department}</p>
                    <p className="mt-4 text-[14px] leading-[1.66] text-[#476285]">{member.bio}</p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-[#E5EEFA] font-mono text-[11px] text-[#526F99]">
                    {member.focus}
                  </div>
                </div>
              </article>)}
          </div>
        </div>
      </section>

      {
    /* Sapphire Blue Closing Band */
  }
      <section className="bg-gradient-to-br from-[#0F274A] via-[#15397A] to-[#1D4ED8] text-white border-t border-[#2563EB]/30">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-18 lg:py-22 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="gsap-reveal max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#BFDBFE]">
              <GraduationCap className="w-4 h-4" />
              <span>{batchName} · {instructorName}</span>
            </div>
            <h2
    className="mt-3 font-display font-bold tracking-[-0.025em] leading-[1.12] text-white text-balance"
    style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.7rem)" }}
  >
              Your {batchName} classroom,{" "}
              <span className="font-serif-editorial italic font-normal text-[#DBEAFE]">
                organized with clarity.
              </span>
            </h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-white/85 max-w-lg">
              Sign in with Google or your registered email and password to access your assignments, forms, push alerts, and evaluation results.
            </p>
          </div>

          <div className="gsap-reveal flex flex-wrap items-center gap-3 shrink-0">
            <button
    type="button"
    onClick={onOpenSignIn}
    className="inline-flex items-center gap-2 px-6 py-3 text-[14px] font-semibold text-[#0F274A] bg-white hover:bg-[#EFF6FF] rounded-lg transition-colors cursor-pointer shadow-sm"
  >
              Student Sign In
              <ArrowRight className="w-4 h-4 text-[#1D4ED8]" />
            </button>
            <button
    type="button"
    onClick={onOpenAdminLogin}
    className="px-6 py-3 text-[14px] font-semibold text-white border border-white/30 hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
  >
              Admin Login
            </button>
          </div>
        </div>
      </section>

      {
    /* Institutional White & Blue Footer */
  }
      <footer className="bg-white border-t border-[#DCE7F7]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
            <BrandMark />
            <span className="text-[12.5px] text-[#526F99]">
              Official {batchName} Student Portal · {instructorName} &amp; Sir Shaheer Hussain
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-[#476285]">
            {NAV_LINKS.map((link) => <a
    key={link.href}
    href={link.href}
    onClick={(e) => {
      e.preventDefault();
      handleNavClick(link.href);
    }}
    className="hover:text-[#1D4ED8] transition-colors"
  >
                {link.label}
              </a>)}
          </div>
        </div>

        <div className="border-t border-[#E5EEFA]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#526F99]">
            <span>© 2026 SMIT Edu · Saylani Mass IT Training · {batchName}</span>
            <button
    type="button"
    onClick={onOpenAdminLogin}
    className="hover:text-[#1D4ED8] transition-colors cursor-pointer font-medium"
  >
              Admin Access (/admin)
            </button>
          </div>
        </div>
      </footer>
    </div>;
}
export {
  LandingWebsite
};
