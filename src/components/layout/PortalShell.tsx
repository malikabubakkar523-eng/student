import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MoreHorizontal,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import type { NotificationItem, StudentNavPage, TeacherNavPage } from '../../types/academic';
import {
  formatShortDate,
  isNotificationVisibleForAccount,
  matchesClassScope,
} from '../../utils/academicLogic';
import { Avatar, BrandMark } from '../ui/Primitives';

interface NavItem<T extends string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const SIDEBAR_EXPANDED_W = 280;
const SIDEBAR_COLLAPSED_W = 72;

export function PortalShell({
  role,
  activePage,
  onNavigate,
  canGoBack = false,
  onBack,
  onNotificationClick,
  pageTitle,
  breadcrumbs,
  globalSearch,
  onGlobalSearchChange,
  headerAction,
  children,
}: {
  role: 'teacher' | 'student';
  activePage: string;
  onNavigate: (page: string) => void;
  canGoBack?: boolean;
  onBack?: () => void;
  onNotificationClick?: (notif: NotificationItem) => void;
  pageTitle: string;
  breadcrumbs: string[];
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const {
    account,
    mode,
    isOnline,
    dbConnected,
    pendingOfflineWrites,
    retryConnection,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    browserPushStatus,
    requestBrowserPushPermission,
    logout,
    enterPreview,
    activeClass,
    assignments,
    forms,
    announcements,
    sessions,
    students,
    submissions,
    currentStudentProfile,
    switchPreviewStudent,
  } = useCampus();
  const hasNetworkError = !isOnline || dbConnected === false;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pushBannerDismissed, setPushBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('smit_edu_push_prompted_v1') === '1';
    } catch {
      return false;
    }
  });

  const dismissPushPrompt = () => {
    setPushBannerDismissed(true);
    try {
      localStorage.setItem('smit_edu_push_prompted_v1', '1');
    } catch {
      // ignore
    }
  };

  const handleEnablePushPrompt = async () => {
    dismissPushPrompt();
    await requestBrowserPushPermission();
  };

  useEffect(() => {
    if (!notifOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
    const prevOverflow = document.body.style.overflow;
    if (isMobileViewport) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      if (isMobileViewport) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [notifOpen]);

  const desktopAsideRef = useRef<HTMLElement | null>(null);
  const sidebarHeaderRef = useRef<HTMLDivElement | null>(null);
  const brandTextRef = useRef<HTMLSpanElement | null>(null);
  const toggleIconRef = useRef<SVGSVGElement | null>(null);
  const sectionLabelRef = useRef<HTMLDivElement | null>(null);
  const previewCardRef = useRef<HTMLDivElement | null>(null);
  const footerPadRef = useRef<HTMLDivElement | null>(null);
  const footerCardRef = useRef<HTMLDivElement | null>(null);
  const userDetailsRef = useRef<HTMLDivElement | null>(null);
  const signOutBtnRef = useRef<HTMLButtonElement | null>(null);
  const desktopTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const hasMountedSidebarRef = useRef(false);
  const prevCollapsedRef = useRef(collapsed);

  const mobileBackdropRef = useRef<HTMLDivElement | null>(null);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const aside = desktopAsideRef.current;
    if (!aside) return;

    const labels = aside.querySelectorAll<HTMLElement>('[data-sidebar-label]');
    const headerEl = sidebarHeaderRef.current;
    const brandTextEl = brandTextRef.current;
    const toggleIconEl = toggleIconRef.current;
    const sectionEl = sectionLabelRef.current;
    const previewEl = previewCardRef.current;
    const footerPadEl = footerPadRef.current;
    const footerCardEl = footerCardRef.current;
    const userDetailsEl = userDetailsRef.current;
    const signOutEl = signOutBtnRef.current;

    const applyImmediate = (isCollapsed: boolean) => {
      desktopTimelineRef.current?.kill();
      aside.style.willChange = 'auto';
      gsap.set(aside, { width: isCollapsed ? SIDEBAR_COLLAPSED_W : SIDEBAR_EXPANDED_W });
      if (headerEl) {
        gsap.set(headerEl, {
          paddingLeft: isCollapsed ? 4 : 16,
          paddingRight: isCollapsed ? 4 : 16,
        });
      }
      if (footerPadEl) {
        gsap.set(footerPadEl, {
          paddingLeft: isCollapsed ? 4 : 12,
          paddingRight: isCollapsed ? 4 : 12,
        });
      }
      if (footerCardEl) {
        gsap.set(footerCardEl, {
          paddingLeft: isCollapsed ? 2 : 10,
          paddingRight: isCollapsed ? 2 : 10,
        });
      }
      if (signOutEl) {
        gsap.set(signOutEl, {
          width: isCollapsed ? 24 : 34,
          height: isCollapsed ? 24 : 34,
          borderRadius: isCollapsed ? 8 : 11,
        });
      }
      if (toggleIconEl) {
        gsap.set(toggleIconEl, { rotation: isCollapsed ? 180 : 0 });
      }
      if (brandTextEl) {
        gsap.set(brandTextEl, {
          opacity: isCollapsed ? 0 : 1,
          x: isCollapsed ? -6 : 0,
          maxWidth: isCollapsed ? 0 : 160,
          marginLeft: isCollapsed ? 0 : 10,
        });
      }
      if (userDetailsEl) {
        gsap.set(userDetailsEl, {
          opacity: isCollapsed ? 0 : 1,
          x: isCollapsed ? -6 : 0,
          maxWidth: isCollapsed ? 0 : 180,
          paddingLeft: isCollapsed ? 0 : 10,
          paddingRight: isCollapsed ? 0 : 6,
        });
      }
      if (sectionEl) {
        gsap.set(sectionEl, {
          height: isCollapsed ? 0 : 'auto',
          opacity: isCollapsed ? 0 : 1,
          paddingTop: isCollapsed ? 0 : 16,
          paddingBottom: isCollapsed ? 0 : 8,
        });
      }
      if (previewEl) {
        gsap.set(previewEl, {
          height: isCollapsed ? 0 : 'auto',
          opacity: isCollapsed ? 0 : 1,
          marginBottom: isCollapsed ? 0 : 10,
        });
      }
      if (labels.length > 0) {
        gsap.set(labels, {
          opacity: isCollapsed ? 0 : 1,
          x: isCollapsed ? -6 : 0,
        });
      }
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!hasMountedSidebarRef.current) {
      hasMountedSidebarRef.current = true;
      prevCollapsedRef.current = collapsed;
      applyImmediate(collapsed);
      return;
    }

    if (prevCollapsedRef.current === collapsed || reducedMotion) {
      prevCollapsedRef.current = collapsed;
      applyImmediate(collapsed);
      return;
    }

    prevCollapsedRef.current = collapsed;
    desktopTimelineRef.current?.kill();

    const tl = gsap.timeline({
      defaults: { overwrite: 'auto' },
      onComplete: () => {
        if (aside) aside.style.willChange = 'auto';
      },
    });
    desktopTimelineRef.current = tl;
    aside.style.willChange = 'width';

    if (collapsed) {
      if (labels.length > 0) {
        tl.to(labels, { opacity: 0, x: -6, duration: 0.13, ease: 'power2.out', stagger: 0.006 }, 0);
      }
      if (brandTextEl) {
        tl.to(
          brandTextEl,
          { opacity: 0, x: -6, maxWidth: 0, marginLeft: 0, duration: 0.15, ease: 'power2.out' },
          0
        );
      }
      if (userDetailsEl) {
        tl.to(
          userDetailsEl,
          { opacity: 0, x: -6, maxWidth: 0, paddingLeft: 0, paddingRight: 0, duration: 0.14, ease: 'power2.out' },
          0
        );
      }
      if (sectionEl) {
        tl.to(
          sectionEl,
          { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0, duration: 0.2, ease: 'power2.inOut' },
          0.02
        );
      }
      if (previewEl) {
        tl.to(
          previewEl,
          { height: 0, opacity: 0, marginBottom: 0, duration: 0.2, ease: 'power2.inOut' },
          0.02
        );
      }
      if (headerEl) {
        tl.to(headerEl, { paddingLeft: 4, paddingRight: 4, duration: 0.28, ease: 'power3.inOut' }, 0.03);
      }
      if (footerPadEl) {
        tl.to(footerPadEl, { paddingLeft: 4, paddingRight: 4, duration: 0.28, ease: 'power3.inOut' }, 0.03);
      }
      if (footerCardEl) {
        tl.to(footerCardEl, { paddingLeft: 2, paddingRight: 2, duration: 0.28, ease: 'power3.inOut' }, 0.03);
      }
      if (signOutEl) {
        tl.to(
          signOutEl,
          { width: 24, height: 24, borderRadius: 8, duration: 0.28, ease: 'power3.inOut' },
          0.03
        );
      }
      if (toggleIconEl) {
        tl.to(toggleIconEl, { rotation: 180, duration: 0.28, ease: 'power3.out' }, 0.03);
      }
      tl.to(aside, { width: SIDEBAR_COLLAPSED_W, duration: 0.28, ease: 'power3.inOut' }, 0.03);
    } else {
      if (headerEl) {
        tl.to(headerEl, { paddingLeft: 16, paddingRight: 16, duration: 0.3, ease: 'power3.out' }, 0);
      }
      if (footerPadEl) {
        tl.to(footerPadEl, { paddingLeft: 12, paddingRight: 12, duration: 0.3, ease: 'power3.out' }, 0);
      }
      if (footerCardEl) {
        tl.to(footerCardEl, { paddingLeft: 10, paddingRight: 10, duration: 0.3, ease: 'power3.out' }, 0);
      }
      if (signOutEl) {
        tl.to(
          signOutEl,
          { width: 34, height: 34, borderRadius: 11, duration: 0.3, ease: 'power3.out' },
          0
        );
      }
      if (toggleIconEl) {
        tl.to(toggleIconEl, { rotation: 0, duration: 0.3, ease: 'power3.out' }, 0);
      }
      tl.to(aside, { width: SIDEBAR_EXPANDED_W, duration: 0.3, ease: 'power3.out' }, 0);
      if (sectionEl) {
        tl.to(
          sectionEl,
          { height: 'auto', opacity: 1, paddingTop: 16, paddingBottom: 8, duration: 0.24, ease: 'power2.out' },
          0.05
        );
      }
      if (previewEl) {
        tl.to(
          previewEl,
          { height: 'auto', opacity: 1, marginBottom: 10, duration: 0.25, ease: 'power2.out' },
          0.05
        );
      }
      if (brandTextEl) {
        tl.to(
          brandTextEl,
          { maxWidth: 160, marginLeft: 10, opacity: 1, x: 0, duration: 0.22, ease: 'power2.out' },
          0.07
        );
      }
      if (userDetailsEl) {
        tl.to(
          userDetailsEl,
          { maxWidth: 180, paddingLeft: 10, paddingRight: 6, opacity: 1, x: 0, duration: 0.22, ease: 'power2.out' },
          0.07
        );
      }
      if (labels.length > 0) {
        tl.to(labels, { opacity: 1, x: 0, duration: 0.2, ease: 'power2.out', stagger: 0.008 }, 0.08);
      }
    }
  }, [collapsed, mode, role]);

  useEffect(() => {
    return () => {
      desktopTimelineRef.current?.kill();
    };
  }, []);

  useLayoutEffect(() => {
    if (!mobileOpen) return;
    const backdrop = mobileBackdropRef.current;
    const drawer = mobileDrawerRef.current;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const ctx = gsap.context(() => {
      if (backdrop) {
        gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
      }
      if (drawer) {
        gsap.fromTo(drawer, { x: -264 }, { x: 0, duration: 0.28, ease: 'power3.out' });
      }
    });
    return () => ctx.revert();
  }, [mobileOpen]);

  const visibleNotifs = notifications.filter((n) =>
    isNotificationVisibleForAccount(n, {
      role,
      uid: account?.uid,
      studentProfile: currentStudentProfile,
      assignments,
      forms,
      announcements,
      sessions,
    })
  );
  const unreadCount = visibleNotifs.filter((n) => !n.read).length;
  const activeClassTarget = activeClass ? { id: activeClass.id, name: activeClass.name } : null;
  const activeClassAssignmentIds = activeClassTarget
    ? new Set(
        assignments
          .filter((a) => matchesClassScope(a, activeClassTarget, { includeGlobal: false }))
          .map((a) => a.id)
      )
    : null;
  const pendingReviewCount = submissions.filter(
    (s) =>
      s.evaluationStatus === 'pending_review' &&
      (!activeClassAssignmentIds || activeClassAssignmentIds.has(s.assignmentId))
  ).length;

  const teacherNav: Array<NavItem<TeacherNavPage>> = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
    { id: 'classes', label: 'Classes', shortLabel: 'Classes', icon: GraduationCap },
    { id: 'assignments', label: 'Assignments', shortLabel: 'Tasks', icon: FolderKanban },
    {
      id: 'submitted_assignments',
      label: 'Submitted Assignments',
      shortLabel: 'Submitted',
      icon: ClipboardCheck,
      badge: pendingReviewCount,
    },
    { id: 'forms', label: 'Forms', shortLabel: 'Forms', icon: FileSpreadsheet },
    { id: 'announcements', label: 'Announcements', shortLabel: 'Notices', icon: Megaphone },
    { id: 'students', label: 'Students', shortLabel: 'Students', icon: Users },
    { id: 'reports', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
    { id: 'staff', label: 'Staff & Admins', shortLabel: 'Staff', icon: ShieldCheck },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
  ];

  // Strictly 5 classic Student Portal pages (Notifications live in the header Bell + push alerts)
  const studentNav: Array<NavItem<StudentNavPage>> = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
    { id: 'assignments', label: 'Assignments', shortLabel: 'Assignments', icon: ClipboardCheck },
    { id: 'forms', label: 'Forms', shortLabel: 'Forms', icon: FileSpreadsheet },
    { id: 'results', label: 'Results', shortLabel: 'Results', icon: Award },
    { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserCircle },
  ];

  const navItems = role === 'teacher' ? teacherNav : studentNav;
  const teacherMobilePrimaryIds = ['dashboard', 'assignments', 'submitted_assignments', 'forms'];

  const mobilePrimaryItems =
    role === 'student'
      ? studentNav
      : navItems.filter((item) => teacherMobilePrimaryIds.includes(item.id));
  const mobileOverflowItems =
    role === 'student'
      ? []
      : navItems.filter((item) => !teacherMobilePrimaryIds.includes(item.id));
  const isOverflowActive = mobileOverflowItems.some((item) => item.id === activePage);

  const handleNavClick = (id: string) => {
    onNavigate(id);
    setMobileOpen(false);
    setMoreOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  };

  const handleOpenNotifItem = (n: NotificationItem) => {
    setNotifOpen(false);
    if (onNotificationClick) {
      onNotificationClick(n);
    } else {
      void markNotificationRead(n.id);
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full w-full bg-[#FFFFFF] border-r border-[#E6EFFA] overflow-hidden">
      <div
        ref={!isMobile ? sidebarHeaderRef : undefined}
        className="h-16 px-4 flex items-center justify-between border-b border-[#EDF3FC] shrink-0 overflow-hidden"
      >
        <BrandMark
          compact={false}
          alwaysRenderLabel={!isMobile}
          labelRef={!isMobile ? brandTextRef : undefined}
        />
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="p-1.5 rounded-lg text-[#476285] hover:bg-[#F2F7FF] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="w-6 h-6 flex items-center justify-center rounded-lg text-[#6B82A3] hover:text-[#0F274A] hover:bg-[#F2F7FF] transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <ChevronLeft ref={toggleIconRef} className="w-4 h-4" />
          </button>
        )}
      </div>

      <div
        ref={!isMobile ? sectionLabelRef : undefined}
        className="overflow-hidden shrink-0 px-3.5 pt-4 pb-2"
        aria-hidden={!isMobile && collapsed ? true : undefined}
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F2F7FF] border border-[#E7F0FF]">
          <span className="w-3.5 h-[2px] rounded-full bg-[#005BFF] shrink-0" />
          <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5B749A] whitespace-nowrap">
            {role === 'teacher' ? 'Admin Menu' : 'Student Menu'}
          </span>
        </div>
      </div>

      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-1.5 space-y-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Primary navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              title={!isMobile && collapsed ? item.label : undefined}
              className={`group relative w-full flex items-center px-2.5 py-1.5 rounded-2xl text-[13.5px] transition-colors duration-150 overflow-hidden cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#0052F5] via-[#0060FF] to-[#0A6EFF] text-white font-semibold shadow-[0_10px_20px_-6px_rgba(0,91,255,0.45)]'
                  : 'bg-[#FFFFFF] text-[#0F274A] font-medium hover:bg-[#F5F9FF]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-0 bottom-0 w-20 bg-white/[0.08] [clip-path:ellipse(80%_130%_at_100%_50%)]"
                />
              )}
              <span
                className={`relative z-10 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${
                  active
                    ? 'bg-transparent text-white'
                    : 'bg-[#F1F6FF] text-[#005BFF] group-hover:bg-[#E4EFFF]'
                }`}
              >
                <Icon className="w-[17px] h-[17px]" />
              </span>
              <span
                data-sidebar-label={!isMobile ? 'true' : undefined}
                aria-hidden={!isMobile && collapsed ? true : undefined}
                className={`relative z-10 flex flex-1 items-center min-w-0 overflow-hidden whitespace-nowrap ${
                  !isMobile && collapsed ? 'pointer-events-none' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-px h-4 ml-2 mr-2 shrink-0 ${
                    active ? 'bg-white/30' : 'bg-[#E5EEFA]'
                  }`}
                />
                <span className="flex-1 text-left truncate text-[12.5px] tracking-[-0.01em]">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`text-[10.5px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded-md mr-1 shrink-0 ${
                      active ? 'bg-white/25 text-white' : 'bg-[#EBF3FF] text-[#005BFF]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
                <ChevronRight
                  className={`w-3.5 h-3.5 shrink-0 ml-0.5 transition-colors duration-150 ${
                    active ? 'text-white/90' : 'text-[#8BA1C2] group-hover:text-[#005BFF]'
                  }`}
                />
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Mode Switcher & User Card */}
      <div
        ref={!isMobile ? footerPadRef : undefined}
        className="px-3 py-3 border-t border-[#EDF3FC] bg-[#FFFFFF] shrink-0 overflow-hidden"
      >
        {mode === 'preview' && (
          <div
            ref={!isMobile ? previewCardRef : undefined}
            className="mb-2.5 overflow-hidden"
            aria-hidden={!isMobile && collapsed ? true : undefined}
          >
            <div className="p-2.5 rounded-xl bg-[#F4F8FF] border border-[#E6EFFA]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-medium text-[#476285] whitespace-nowrap">
                  Preview Workspace
                </span>
                <button
                  type="button"
                  tabIndex={!isMobile && collapsed ? -1 : 0}
                  onClick={() => enterPreview(role === 'teacher' ? 'student' : 'teacher')}
                  className="text-[11px] font-semibold text-[#005BFF] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Switch to {role === 'teacher' ? 'Student' : 'Teacher'}
                </button>
              </div>
              {role === 'student' && students.length > 0 && (
                <select
                  aria-label="Preview student account"
                  tabIndex={!isMobile && collapsed ? -1 : 0}
                  value={currentStudentProfile?.id || ''}
                  onChange={(e) => switchPreviewStudent(e.target.value)}
                  className="w-full px-2 py-1 text-xs rounded-md bg-white border border-[#C7D7EE] text-[#0F274A]"
                >
                  {students.slice(0, 6).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        )}

        <div
          ref={!isMobile ? footerCardRef : undefined}
          className="px-2.5 py-2 rounded-2xl bg-[#F4F8FF] border border-[#E6EFFA] flex items-center justify-between"
        >
          <Avatar
            src={account?.photoUrl}
            name={account?.displayName || 'User'}
            size="sm"
            shape="circle"
            tone="solid"
          />
          <div
            ref={!isMobile ? userDetailsRef : undefined}
            aria-hidden={!isMobile && collapsed ? true : undefined}
            className="flex-1 min-w-0 overflow-hidden whitespace-nowrap pl-2.5 pr-1.5"
          >
            <div className="text-[13px] font-bold text-[#0F274A] truncate leading-tight">
              {account?.displayName || 'Campus User'}
            </div>
            <div className="text-[11px] text-[#6B82A3] truncate mt-0.5">
              {role === 'teacher' ? 'Instructor · Admin' : currentStudentProfile?.studentId || 'Student'}
            </div>
          </div>
          <button
            ref={!isMobile ? signOutBtnRef : undefined}
            type="button"
            onClick={() => void logout()}
            aria-label="Sign out"
            title="Sign Out"
            className="w-[34px] h-[34px] flex items-center justify-center rounded-[11px] bg-[#EAF2FF] hover:bg-[#DCEAFE] text-[#005BFF] transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  // Mobile ALWAYS displays top header (with Back button + Menu + Notifications);
  // Desktop shows global header for Student Portal or Teacher Dashboard.
  const showDesktopHeader = role === 'student' || activePage === 'dashboard';

  return (
    <div className="min-h-screen flex bg-[#FFFFFF] text-[#0F274A]">
      {/* Desktop Sidebar */}
      <aside
        ref={desktopAsideRef}
        style={{ width: SIDEBAR_EXPANDED_W }}
        className="hidden lg:block shrink-0 sticky top-0 h-screen overflow-hidden"
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Out Drawer (Student Portal only; Admin uses bottom More sheet) */}
      {mobileOpen && role === 'student' && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            ref={mobileBackdropRef}
            className="fixed inset-0 bg-[#08142B]/55"
            onClick={() => setMobileOpen(false)}
          />
          <aside ref={mobileDrawerRef} className="relative w-[264px] max-w-[85vw] h-full z-10">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#FFFFFF]">
        <header
          className={`sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 items-center justify-between gap-4 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E6EFFA] ${
            showDesktopHeader ? 'flex' : 'flex lg:hidden'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {canGoBack && onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Go back"
                className="lg:hidden p-2 -ml-2 rounded-lg text-[#0F274A] bg-[#EFF6FF] hover:bg-[#DBEAFE] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[#1D4ED8]" />
              </button>
            )}
            {role === 'student' && (
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className={`lg:hidden p-2 ${canGoBack && onBack ? '' : '-ml-2'} rounded-lg text-[#39557D] hover:bg-[#EFF6FF] shrink-0`}
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#6B82A3]">
                {breadcrumbs.map((b, idx) => (
                  <React.Fragment key={b}>
                    {idx > 0 && <span aria-hidden="true">/</span>}
                    <span className="truncate">{b}</span>
                  </React.Fragment>
                ))}
              </div>
              <h1 className="font-display text-[15px] sm:text-[17px] font-bold tracking-tight text-[#0F274A] truncate leading-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Search Input (Dashboard or Teacher Portal) */}
              {(role === 'teacher' || activePage === 'dashboard' || activePage === 'assignments') && (
                <div className="hidden md:flex items-center relative w-56 lg:w-64">
                  <Search className="w-4 h-4 text-[#7D95B5] absolute left-3 pointer-events-none" />
                  <input
                    type="search"
                    value={globalSearch}
                    onChange={(e) => onGlobalSearchChange(e.target.value)}
                    placeholder={role === 'teacher' ? 'Search assignments, students…' : 'Search assignments…'}
                    aria-label="Global search"
                    className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#FFFFFF] border border-[#DCE7F7] rounded-lg text-[#0F274A] placeholder:text-[#7D95B5] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              )}

              {headerAction && <div className="hidden sm:flex items-center">{headerAction}</div>}

              {/* Live Network / Offline Error Pill */}
              {hasNetworkError ? (
                <button
                  type="button"
                  onClick={() => void retryConnection()}
                  aria-label="Network error — offline mode active, tap to retry"
                  title="No internet connection. Tap to retry."
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold hover:bg-[#FEE2E2] transition-colors cursor-pointer shrink-0"
                >
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Offline</span>
                </button>
              ) : pendingOfflineWrites > 0 ? (
                <span
                  aria-live="polite"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-semibold shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">Syncing ({pendingOfflineWrites})</span>
                </span>
              ) : null}

              {/* Notifications Bell + Push Alerts Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative p-2 rounded-lg text-[#39557D] bg-[#FFFFFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] transition-colors cursor-pointer"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1D4ED8] text-white text-[10px] font-mono font-semibold flex items-center justify-center shadow-xs">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="hidden lg:block absolute right-0 mt-2 w-96 bg-white border border-[#DCE7F7] rounded-xl shadow-xl overflow-hidden z-40">
                    <div className="px-4 py-3 border-b border-[#E5EEFA] bg-[#FFFFFF] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#0F274A]">Notifications</span>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] font-mono text-[10px] font-bold">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    {browserPushStatus === 'default' && (
                      <div className="px-4 py-2.5 bg-[#EFF6FF] border-b border-[#DBEAFE] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <BellRing className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                          <span className="text-[11.5px] font-medium text-[#1E3A6B] truncate">
                            Enable instant browser push alerts
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void requestBrowserPushPermission()}
                          className="px-2.5 py-1 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          Enable
                        </button>
                      </div>
                    )}

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EFF5FF]">
                      {visibleNotifs.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotifItem(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F5F9FF] transition-colors cursor-pointer ${
                            !n.read ? 'bg-[#EFF6FF]/75' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0F274A] leading-snug">
                              {n.title}
                            </span>
                            {!n.read && <span className="w-2 h-2 mt-1 rounded-full bg-[#1D4ED8] shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-xs text-[#476285] line-clamp-2">{n.message}</p>
                          <div className="mt-1.5 flex items-center justify-between text-[10.5px]">
                            <span className="font-mono text-[#6B82A3]">{formatShortDate(n.createdAt)}</span>
                            <span className="font-semibold text-[#1D4ED8]">Open →</span>
                          </div>
                        </button>
                      ))}
                      {visibleNotifs.length === 0 && (
                        <div className="px-4 py-8 text-center text-xs text-[#6B82A3]">
                          You are all caught up.
                        </div>
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-[#E5EEFA] bg-[#FFFFFF] flex items-center justify-between">
                      {role === 'teacher' ? (
                        <button
                          type="button"
                          onClick={() => handleNavClick('submitted_assignments')}
                          className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          View submitted assignments →
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#526F99]">
                          Tap any notification to jump directly to its task
                        </span>
                      )}
                      {browserPushStatus === 'granted' && (
                        <span className="text-[10.5px] font-mono font-semibold text-[#15803D]">
                          Push Active
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                  }}
                  aria-label="Open profile menu"
                  className="flex items-center gap-2 p-1 rounded-lg hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                >
                  <Avatar src={account?.photoUrl} name={account?.displayName || 'User'} size="sm" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white border border-[#DCE7F7] rounded-xl shadow-lg overflow-hidden z-40">
                    <div className="px-4 py-3 border-b border-[#E5EEFA]">
                      <p className="text-sm font-semibold text-[#0F274A] truncate">
                        {account?.displayName}
                      </p>
                      <p className="text-xs text-[#6B82A3] truncate">{account?.email}</p>
                    </div>
                    <div className="p-1.5">
                      {mode === 'preview' && (
                        <button
                          type="button"
                          onClick={() => {
                            enterPreview(role === 'teacher' ? 'student' : 'teacher');
                            setProfileOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#39557D] hover:bg-[#EFF6FF] rounded-lg cursor-pointer"
                        >
                          <BookOpen className="w-4 h-4" />
                          Switch to {role === 'teacher' ? 'Student' : 'Teacher'} Portal
                        </button>
                      )}
                      {role === 'student' && (
                        <button
                          type="button"
                          onClick={() => handleNavClick('profile')}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#39557D] hover:bg-[#EFF6FF] rounded-lg cursor-pointer"
                        >
                          <UserCircle className="w-4 h-4" />
                          Profile
                        </button>
                      )}
                      {role === 'teacher' && (
                        <button
                          type="button"
                          onClick={() => handleNavClick('settings')}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#39557D] hover:bg-[#EFF6FF] rounded-lg cursor-pointer"
                        >
                          <Settings className="w-4 h-4" />
                          Portal Settings
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          void logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#B91C1C] hover:bg-[#FEE2E2]/60 rounded-lg cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

        {/* Visible Network Error / Offline Banner across all Desktop & Mobile views */}
        {hasNetworkError && (
          <div
            role="status"
            aria-live="polite"
            className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
                <WifiOff className="w-4 h-4" />
              </div>
              <div className="min-w-0 text-xs text-[#991B1B]">
                <span className="font-bold">
                  {!isOnline ? 'No Internet Connection' : 'Connection Interrupted'}
                </span>
                <span className="mx-1.5">·</span>
                <span>
                  Offline cache is active — saved records remain readable
                  {pendingOfflineWrites > 0
                    ? ` and ${pendingOfflineWrites} pending update${pendingOfflineWrites === 1 ? '' : 's'} will sync automatically.`
                    : ' and changes will sync once back online.'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void retryConnection()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#FECACA] hover:bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* First-time device notification prompt */}
        {browserPushStatus === 'default' && !pushBannerDismissed && (
          <div className="px-4 sm:px-6 lg:px-8 pt-3 max-w-[1440px] w-full mx-auto">
            <div className="bg-[#FFFFFF] border border-[#BFDBFE] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F274A]">Enable real-time campus notifications?</p>
                  <p className="text-[11px] text-[#526F99] truncate">
                    Get instant alerts on this device for new assignments, form links, grades, and announcements.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={dismissPushPrompt}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#526F99] hover:text-[#0F274A] rounded-lg cursor-pointer"
                >
                  Not now
                </button>
                <button
                  type="button"
                  onClick={() => void handleEnablePushPrompt()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg shadow-xs cursor-pointer"
                >
                  Allow Alerts
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Scroll Viewport (pb-24 on mobile clears the fixed bottom bar) */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:py-5">
          {children}
        </main>
      </div>

      {/* Teacher Mobile "More" Bottom Sheet for Extra Routes */}
      {moreOpen && role === 'teacher' && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div className="fixed inset-0 bg-[#08142B]/50" onClick={() => setMoreOpen(false)} />
          <div className="relative z-10 bg-white border-t border-[#DCE7F7] rounded-t-2xl p-4 pb-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5EEFA]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar src={account?.photoUrl} name={account?.displayName || 'User'} size="sm" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F274A] truncate">{account?.displayName}</div>
                  <div className="text-[11px] text-[#526F99] truncate">{account?.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close more menu"
                className="p-1.5 rounded-lg text-[#526F99] hover:bg-[#EFF6FF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {mobileOverflowItems.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-[#FFFFFF] text-[#0F274A] border-[#DCE7F7] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {item.badge && item.badge > 0 ? (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                            active ? 'bg-white/25 text-white' : 'bg-[#DBEAFE] text-[#1D4ED8]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void logout();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#B91C1C]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#FFFFFF]/95 backdrop-blur-sm border-t border-[#DCE7F7] grid grid-cols-5 items-center px-1 shadow-[0_-4px_16px_rgba(15,39,74,0.06)]"
      >
        {mobilePrimaryItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 h-full px-1 transition-colors cursor-pointer ${
                active ? 'text-[#1D4ED8]' : 'text-[#526F99] hover:text-[#0F274A]'
              }`}
            >
              <div className="relative">
                <Icon className="w-[18px] h-[18px]" />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#1D4ED8] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </div>
              <span className="text-[10px] font-semibold truncate max-w-full">
                {item.shortLabel || item.label}
              </span>
              {active && <span className="absolute top-0 left-3 right-3 h-0.5 bg-[#1D4ED8] rounded-full" />}
            </button>
          );
        })}

        {role === 'teacher' && (
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`relative flex flex-col items-center justify-center gap-1 h-full px-1 transition-colors cursor-pointer ${
              moreOpen || isOverflowActive ? 'text-[#1D4ED8]' : 'text-[#526F99] hover:text-[#0F274A]'
            }`}
          >
            <MoreHorizontal className="w-[18px] h-[18px]" />
            <span className="text-[10px] font-semibold">More</span>
            {(moreOpen || isOverflowActive) && (
              <span className="absolute top-0 left-3 right-3 h-0.5 bg-[#1D4ED8] rounded-full" />
            )}
          </button>
        )}
      </nav>

      {/* Dedicated Full-Screen Mobile Notifications Page */}
      {notifOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          className="fixed inset-0 z-[60] lg:hidden bg-[#FFFFFF] flex flex-col"
        >
          <header className="h-14 px-4 border-b border-[#E6EFFA] bg-[#FFFFFF] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label="Back from notifications"
                className="w-9 h-9 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4.5 h-4.5" />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-base font-bold text-[#0F274A] truncate">
                  Notifications
                </h2>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white font-mono text-[10.5px] font-bold shrink-0">
                    {unreadCount}
                  </span>
                )}
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer px-2 py-1"
              >
                Mark all read
              </button>
            )}
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#FFFFFF]">
            {browserPushStatus === 'default' && (
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
                    <BellRing className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F274A]">Enable Device Alerts</p>
                    <p className="text-[11px] text-[#476285]">
                      Receive instant alerts for new notices and tasks.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void requestBrowserPushPermission()}
                  className="px-3.5 py-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Enable
                </button>
              </div>
            )}

            {visibleNotifs.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-20 px-6">
                <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mb-4">
                  <Bell className="w-7 h-7" />
                </div>
                <h3 className="font-display text-base font-bold text-[#0F274A]">
                  You are all caught up
                </h3>
                <p className="mt-1.5 text-sm text-[#526F99] max-w-xs leading-relaxed">
                  New assignments, grades, form links, and announcements will appear clearly here.
                </p>
              </div>
            ) : (
              visibleNotifs.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpenNotifItem(n)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                    !n.read
                      ? 'bg-[#EFF6FF]/75 border-[#93C5FD]'
                      : 'bg-[#FFFFFF] border-[#DCE7F7] hover:bg-[#F8FBFF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          !n.read ? 'bg-[#1D4ED8] text-white' : 'bg-[#EFF6FF] text-[#1D4ED8]'
                        }`}
                      >
                        <Bell className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-bold text-[#0F274A] leading-snug">
                        {n.title}
                      </span>
                    </div>
                    {!n.read && <span className="w-2.5 h-2.5 mt-1.5 rounded-full bg-[#1D4ED8] shrink-0" />}
                  </div>

                  <p className="mt-2.5 text-[13px] text-[#39557D] leading-relaxed whitespace-pre-wrap">
                    {n.message}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-[#E5EEFA] flex items-center justify-between text-xs">
                    <span className="font-mono text-[#6B82A3]">{formatShortDate(n.createdAt)}</span>
                    <span className="font-semibold text-[#1D4ED8]">Open →</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <footer className="px-4 py-3 border-t border-[#E6EFFA] bg-[#FFFFFF] flex items-center justify-between gap-3 shrink-0">
            {role === 'teacher' ? (
              <button
                type="button"
                onClick={() => handleNavClick('submitted_assignments')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                View submitted assignments →
              </button>
            ) : (
              <span className="text-xs text-[#526F99]">
                {browserPushStatus === 'granted' ? 'Push alerts active' : 'Tap any card to open'}
              </span>
            )}
            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="px-4 py-2 rounded-full bg-[#0F274A] text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
