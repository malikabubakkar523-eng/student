export const STUDENT_PAGE_STORAGE_KEY = "smit_edu_student_page_v1";
export const TEACHER_PAGE_STORAGE_KEY = "smit_edu_teacher_page_v1";

export const VALID_STUDENT_PAGES = new Set([
  "dashboard",
  "assignments",
  "forms",
  "announcements",
  "results",
  "profile",
]);

export const VALID_TEACHER_PAGES = new Set([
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
  "settings",
]);

export const TEACHER_TITLES = {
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
  settings: "Settings",
};

export const STUDENT_TITLES = {
  dashboard: "Dashboard",
  assignments: "Assignments",
  forms: "Forms",
  announcements: "Announcements",
  results: "Results",
  profile: "Settings",
};

export function readInitialStudentPage() {
  try {
    const raw = localStorage.getItem(STUDENT_PAGE_STORAGE_KEY);
    if (raw && VALID_STUDENT_PAGES.has(raw)) return raw;
  } catch {
    // ignore
  }
  return "dashboard";
}

export function readInitialTeacherPage() {
  try {
    const raw = localStorage.getItem(TEACHER_PAGE_STORAGE_KEY);
    if (raw && VALID_TEACHER_PAGES.has(raw)) return raw;
  } catch {
    // ignore
  }
  return "dashboard";
}

export function resolveRouteFromLocation() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(window.location.search);
  if (path === "/reset-password" || params.get("view") === "reset-password") {
    return "reset-password";
  }
  if (path === "/admin" || params.get("view") === "admin") {
    return "admin";
  }
  if (path === "/signin" || path === "/login" || params.get("view") === "signin") {
    return "signin";
  }
  return "website";
}
