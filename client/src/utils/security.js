const COMMON_WEAK_PASSWORDS = /* @__PURE__ */ new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty123",
  "admin123",
  "welcome1",
  "letmein1",
  "smit1234",
  "student1",
  "abcd1234",
  "11111111",
  "00000000"
]);
const MIN_PASSWORD_LENGTH = 8;
function validatePasswordStrength(password) {
  const errors = [];
  const trimmed = password || "";
  if (trimmed.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (!/[a-z]/.test(trimmed)) {
    errors.push("Include at least one lowercase letter (a\u2013z).");
  }
  if (!/[A-Z]/.test(trimmed)) {
    errors.push("Include at least one uppercase letter (A\u2013Z).");
  }
  if (!/[0-9]/.test(trimmed)) {
    errors.push("Include at least one number (0\u20139).");
  }
  if (COMMON_WEAK_PASSWORDS.has(trimmed.toLowerCase())) {
    errors.push("Avoid commonly guessed passwords.");
  }
  let rawScore = 0;
  if (trimmed.length >= MIN_PASSWORD_LENGTH) rawScore += 1;
  if (/[a-z]/.test(trimmed) && /[A-Z]/.test(trimmed)) rawScore += 1;
  if (/[0-9]/.test(trimmed)) rawScore += 1;
  if (/[^a-zA-Z0-9]/.test(trimmed) || trimmed.length >= 12) rawScore += 1;
  if (COMMON_WEAK_PASSWORDS.has(trimmed.toLowerCase()) || trimmed.length < MIN_PASSWORD_LENGTH) {
    rawScore = Math.min(rawScore, 1);
  }
  const score = Math.max(0, Math.min(4, rawScore));
  const labels = [
    "Too weak",
    "Weak",
    "Fair",
    "Strong",
    "Very strong"
  ];
  return {
    valid: errors.length === 0,
    score,
    label: labels[score],
    errors
  };
}
function isSafeHttpUrl(raw) {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;
function isSafeImageDataOrUrl(raw) {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  if (trimmed.toLowerCase().startsWith("data:")) {
    return SAFE_DATA_IMAGE_RE.test(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}
const MAX_ANNOUNCEMENT_FILE_BYTES = 350 * 1024;
const BLOCKED_FILE_EXT_RE = /\.(html?|svgz?|xhtml|js|mjs|cjs|ts|tsx|jsx|exe|bat|cmd|sh|ps1|vbs|msi|dll|scr|jar|php)$/i;
const SAFE_DATA_ANNOUNCEMENT_FILE_RE = /^data:(application\/(pdf|zip|x-zip-compressed|msword|vnd\.openxmlformats-officedocument\.[a-z0-9.]+|vnd\.ms-(excel|powerpoint))|text\/(plain|csv)|image\/(jpeg|jpg|png|webp|gif));base64,[a-zA-Z0-9+/=]+$/i;
function isSafeAnnouncementFileUrl(raw) {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith("data:")) {
    return trimmed.length <= 55e4 && SAFE_DATA_ANNOUNCEMENT_FILE_RE.test(trimmed);
  }
  return trimmed.length <= 500 && isSafeHttpUrl(trimmed);
}
function validateAnnouncementFile(file) {
  const cleanName = (file.name || "").trim();
  if (!cleanName || file.size <= 0) {
    return { ok: false, error: "Selected file is empty." };
  }
  if (BLOCKED_FILE_EXT_RE.test(cleanName)) {
    return {
      ok: false,
      error: "Executable, HTML, and SVG files are blocked for security. Upload PDF, Office, CSV, TXT, ZIP, or raster images."
    };
  }
  if (file.size > MAX_ANNOUNCEMENT_FILE_BYTES) {
    return {
      ok: false,
      error: "File exceeds the 350 KB direct upload limit. Upload large files to Drive and attach via Link instead."
    };
  }
  const lowerName = cleanName.toLowerCase();
  const mime = (file.type || "").toLowerCase();
  const extMimeMap = [
    [/\.pdf$/, "application/pdf"],
    [/\.txt$/, "text/plain"],
    [/\.csv$/, "text/csv"],
    [/\.zip$/, "application/zip"],
    [/\.doc$/, "application/msword"],
    [/\.docx$/, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    [/\.xls$/, "application/vnd.ms-excel"],
    [/\.xlsx$/, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    [/\.ppt$/, "application/vnd.ms-powerpoint"],
    [/\.pptx$/, "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    [/\.(jpg|jpeg)$/, "image/jpeg"],
    [/\.png$/, "image/png"],
    [/\.webp$/, "image/webp"],
    [/\.gif$/, "image/gif"]
  ];
  const allowedMimes = new Set(extMimeMap.map(([, m]) => m).concat(["application/x-zip-compressed"]));
  let resolvedMime = allowedMimes.has(mime) ? mime : "";
  if (!resolvedMime) {
    const matched = extMimeMap.find(([re]) => re.test(lowerName));
    if (matched) resolvedMime = matched[1];
  }
  if (!resolvedMime) {
    return {
      ok: false,
      error: "Unsupported file type. Allowed: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, CSV, TXT, ZIP, or JPG/PNG/WebP/GIF."
    };
  }
  return { ok: true, normalizedMime: resolvedMime };
}
function formatFileSizeLabel(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "1 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;
function validateImageMagicBytes(bytes, fileName, fileSizeBytes) {
  if (fileSizeBytes <= 0) {
    return { ok: false, error: "Selected image file is empty." };
  }
  if (fileSizeBytes > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, error: "Image file is too large. Please select an image under 10 MB." };
  }
  const lowerName = (fileName || "").toLowerCase();
  if (lowerName.endsWith(".svg") || lowerName.endsWith(".svgz") || lowerName.endsWith(".html") || lowerName.endsWith(".htm")) {
    return { ok: false, error: "SVG and HTML files are not allowed. Please upload a JPG, PNG, WebP, or GIF image." };
  }
  if (bytes.length < 12) {
    return { ok: false, error: "Unsupported or corrupted image file." };
  }
  let firstNonWs = 0;
  while (firstNonWs < bytes.length && (bytes[firstNonWs] === 32 || bytes[firstNonWs] === 9 || bytes[firstNonWs] === 10 || bytes[firstNonWs] === 13)) {
    firstNonWs += 1;
  }
  if (bytes[firstNonWs] === 60) {
    return { ok: false, error: "SVG and HTML content cannot be uploaded as an image." };
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return { ok: true, mime: "image/jpeg" };
  }
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10) {
    return { ok: true, mime: "image/png" };
  }
  if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 56 && (bytes[4] === 55 || bytes[4] === 57) && bytes[5] === 97) {
    return { ok: true, mime: "image/gif" };
  }
  if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) {
    return { ok: true, mime: "image/webp" };
  }
  return { ok: false, error: "Please upload a valid JPG, PNG, WebP, or GIF image." };
}
class LoginThrottle {
  records = /* @__PURE__ */ new Map();
  windowMs = 15 * 60 * 1e3;
  normalizeKey(scope, identifier) {
    return `${scope}:${String(identifier || "").trim().toLowerCase() || "unknown"}`;
  }
  getCooldownMs(failures) {
    if (failures >= 10) return 5 * 60 * 1e3;
    if (failures >= 8) return 2 * 60 * 1e3;
    if (failures >= 5) return 30 * 1e3;
    return 0;
  }
  check(scope, identifier, now = Date.now()) {
    const key = this.normalizeKey(scope, identifier);
    const rec = this.records.get(key);
    if (!rec) return { allowed: true, retryAfterSec: 0 };
    if (now - rec.lastAttempt > this.windowMs && rec.lockedUntil <= now) {
      this.records.delete(key);
      return { allowed: true, retryAfterSec: 0 };
    }
    if (rec.lockedUntil > now) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1e3))
      };
    }
    return { allowed: true, retryAfterSec: 0 };
  }
  recordFailure(scope, identifier, now = Date.now()) {
    const key = this.normalizeKey(scope, identifier);
    const existing = this.records.get(key);
    const expired = existing && now - existing.lastAttempt > this.windowMs && existing.lockedUntil <= now;
    const failures = !existing || expired ? 1 : existing.failures + 1;
    const cooldownMs = this.getCooldownMs(failures);
    const lockedUntil = cooldownMs > 0 ? now + cooldownMs : 0;
    this.records.set(key, {
      failures,
      lockedUntil,
      lastAttempt: now
    });
    return {
      locked: cooldownMs > 0,
      retryAfterSec: cooldownMs > 0 ? Math.ceil(cooldownMs / 1e3) : 0,
      failures
    };
  }
  recordSuccess(scope, identifier) {
    this.records.delete(this.normalizeKey(scope, identifier));
  }
}
const sharedLoginThrottle = new LoginThrottle();
function redactEmail(email) {
  if (!email || typeof email !== "string") return "unknown";
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0) return "redacted";
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}
const SENSITIVE_META_KEYS = /password|token|secret|credential|authorization|cookie|email|apikey/i;
function sanitizeSecurityMeta(meta) {
  const clean = {};
  if (!meta) return clean;
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_META_KEYS.test(k)) continue;
    if (typeof v === "string") {
      clean[k] = v.slice(0, 120);
    } else if (typeof v === "number" || typeof v === "boolean") {
      clean[k] = v;
    }
  }
  return clean;
}
function logSecurityEvent(event, meta) {
  const isDev = typeof import.meta !== "undefined" && Boolean(import.meta.env?.DEV);
  if (!isDev) return;
  const entry = {
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    event,
    ...sanitizeSecurityMeta(meta)
  };
  if (event.includes("failed") || event.includes("denied") || event.includes("throttled") || event.includes("error")) {
    console.warn("[security]", JSON.stringify(entry));
  } else {
    console.info("[security]", JSON.stringify(entry));
  }
}
function sanitizeFormAnswerValue(val, maxLen = 4e3) {
  if (typeof val === "string") {
    return val.slice(0, maxLen);
  }
  if (Array.isArray(val)) {
    return val.slice(0, 50).map((item) => String(item).slice(0, 300));
  }
  if (typeof val === "number" && Number.isFinite(val)) {
    return val;
  }
  return "";
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMBER_RE = /^-?\d+(\.\d+)?$/;
const PHONE_CHARS_RE = /^[+\d\s\-()]+$/;
function validateFormAnswerByType(question, value) {
  const label = question.label || "this field";
  if (question.type === "section") {
    return { valid: true };
  }
  if (question.type === "checkboxes") {
    const arr = Array.isArray(value) ? value.map((v) => String(v).trim()).filter(Boolean) : typeof value === "string" && value.trim() ? value.split(",").map((v) => v.trim()).filter(Boolean) : [];
    if (question.required && arr.length === 0) {
      return { valid: false, error: `Please select at least one option for "${label}".` };
    }
    return { valid: true, normalized: arr.slice(0, 50) };
  }
  const rawStr = value === void 0 || value === null ? "" : String(value).trim();
  if (!rawStr) {
    if (question.required) {
      return { valid: false, error: `Please answer the required question: "${label}".` };
    }
    return { valid: true, normalized: "" };
  }
  switch (question.type) {
    case "number": {
      if (!NUMBER_RE.test(rawStr)) {
        return { valid: false, error: `Please enter numbers only for "${label}".` };
      }
      const parsed = Number(rawStr);
      if (!Number.isFinite(parsed)) {
        return { valid: false, error: `Please enter a valid number for "${label}".` };
      }
      return { valid: true, normalized: parsed };
    }
    case "linear_rating": {
      const max = question.scaleMax || 5;
      if (!/^\d+$/.test(rawStr)) {
        return { valid: false, error: `Please pick a rating between 1 and ${max} for "${label}".` };
      }
      const parsed = Number(rawStr);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > max) {
        return { valid: false, error: `Rating for "${label}" must be between 1 and ${max}.` };
      }
      return { valid: true, normalized: parsed };
    }
    case "email": {
      if (!EMAIL_RE.test(rawStr)) {
        return { valid: false, error: `Please enter a valid email address for "${label}".` };
      }
      return { valid: true, normalized: rawStr.toLowerCase().slice(0, 180) };
    }
    case "phone": {
      const digitsOnly = rawStr.replace(/\D/g, "");
      if (!PHONE_CHARS_RE.test(rawStr) || digitsOnly.length < 7 || digitsOnly.length > 15) {
        return { valid: false, error: `Please enter a valid phone number (7\u201315 digits) for "${label}".` };
      }
      return { valid: true, normalized: rawStr.slice(0, 32) };
    }
    case "url":
    case "file_upload": {
      if (!isSafeHttpUrl(rawStr)) {
        return { valid: false, error: `Please enter a valid http:// or https:// link for "${label}".` };
      }
      return { valid: true, normalized: rawStr.slice(0, 500) };
    }
    case "date": {
      if (Number.isNaN(new Date(rawStr).getTime())) {
        return { valid: false, error: `Please choose a valid date for "${label}".` };
      }
      return { valid: true, normalized: rawStr.slice(0, 40) };
    }
    case "long_answer":
      return { valid: true, normalized: rawStr.slice(0, 4e3) };
    default:
      return { valid: true, normalized: rawStr.slice(0, 1e3) };
  }
}
function toLocalDateTimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function generateStrongPassword(length = 12) {
  const safeLen = Math.max(MIN_PASSWORD_LENGTH, Math.min(32, Math.floor(length)));
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;
  const bytes = new Uint32Array(safeLen);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error("Secure random generator is unavailable in this environment.");
  }
  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length]
  ];
  for (let i = 3; i < safeLen; i += 1) {
    chars.push(all[bytes[i] % all.length]);
  }
  const shuffleBytes = new Uint32Array(chars.length);
  globalThis.crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join("");
}
export {
  LoginThrottle,
  MAX_ANNOUNCEMENT_FILE_BYTES,
  MAX_IMAGE_UPLOAD_BYTES,
  MIN_PASSWORD_LENGTH,
  formatFileSizeLabel,
  generateStrongPassword,
  isSafeAnnouncementFileUrl,
  isSafeHttpUrl,
  isSafeImageDataOrUrl,
  logSecurityEvent,
  redactEmail,
  sanitizeFormAnswerValue,
  sanitizeSecurityMeta,
  sharedLoginThrottle,
  toLocalDateTimeInput,
  validateAnnouncementFile,
  validateFormAnswerByType,
  validateImageMagicBytes,
  validatePasswordStrength
};
