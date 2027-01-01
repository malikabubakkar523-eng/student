import {
  DEFAULT_SETTINGS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ASSIGNMENTS,
  INITIAL_BATCHES,
  INITIAL_FORMS,
  INITIAL_FORM_RESPONSES,
  INITIAL_NOTIFICATIONS,
  INITIAL_SESSIONS,
  INITIAL_STUDENTS,
  INITIAL_SUBMISSIONS
} from "../data/seedData";
import { BOOTSTRAPPED_ADMIN_EMAIL } from "../services/api";
const PREVIEW_STORAGE_KEY = "smit_edu_preview_state_v1";
const DEFAULT_STAFF_OWNER = {
  id: "staff_owner",
  fullName: "Shaheer Ali",
  email: BOOTSTRAPPED_ADMIN_EMAIL,
  staffRole: "admin",
  title: "Lead Instructor & Primary Admin",
  status: "active",
  isOwner: true,
  addedBy: "System",
  createdAt: "2026-01-01T00:00:00.000Z"
};
function defaultPreviewState() {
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
    attendance: [],
    settings: DEFAULT_SETTINGS
  };
}
function loadPreviewState() {
  try {
    const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (!raw) return defaultPreviewState();
    const parsed = JSON.parse(raw);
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
      staffAdmins: Array.isArray(parsed.staffAdmins) && parsed.staffAdmins.length > 0 ? parsed.staffAdmins : [DEFAULT_STAFF_OWNER],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : DEFAULT_SETTINGS
    };
  } catch {
    return defaultPreviewState();
  }
}
export {
  DEFAULT_STAFF_OWNER,
  PREVIEW_STORAGE_KEY,
  defaultPreviewState,
  loadPreviewState
};
