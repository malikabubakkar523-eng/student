const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";
const AUTH_TOKEN_KEY = "smit_edu_jwt_v1";
const BOOTSTRAPPED_ADMIN_EMAIL = "shaheer.dev.ali@gmail.com";
const BOOTSTRAPPED_ADMIN_EMAILS = [BOOTSTRAPPED_ADMIN_EMAIL];
function isBootstrappedAdminEmail(email) {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.some((entry) => entry.toLowerCase() === normalized);
}
function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}
function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
  }
}
async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...options.headers
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });
  const body = await res.json().catch(() => ({ ok: false, error: "Invalid server response" }));
  if (!res.ok || body?.ok === false) {
    const err = new Error(body?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return body.data;
}
async function testServerConnection() {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return false;
  }
  try {
    await apiRequest("/health");
    return true;
  } catch {
    return false;
  }
}
export {
  API_BASE,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BOOTSTRAPPED_ADMIN_EMAILS,
  apiRequest,
  getAuthToken,
  isBootstrappedAdminEmail,
  setAuthToken,
  testServerConnection
};
