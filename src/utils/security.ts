/**
 * Core client-side security helpers for SMIT Edu.
 * Note: Client-side validation improves UX and defense-in-depth, while
 * authoritative enforcement lives in Firebase Authentication and firestore.rules.
 */

export interface PasswordStrengthResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  errors: string[];
}

const COMMON_WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'admin123',
  'welcome1',
  'letmein1',
  'smit1234',
  'student1',
  'abcd1234',
  '11111111',
  '00000000',
]);

export const MIN_PASSWORD_LENGTH = 8;

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const errors: string[] = [];
  const trimmed = password || '';

  if (trimmed.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (!/[a-z]/.test(trimmed)) {
    errors.push('Include at least one lowercase letter (a–z).');
  }
  if (!/[A-Z]/.test(trimmed)) {
    errors.push('Include at least one uppercase letter (A–Z).');
  }
  if (!/[0-9]/.test(trimmed)) {
    errors.push('Include at least one number (0–9).');
  }
  if (COMMON_WEAK_PASSWORDS.has(trimmed.toLowerCase())) {
    errors.push('Avoid commonly guessed passwords.');
  }

  let rawScore = 0;
  if (trimmed.length >= MIN_PASSWORD_LENGTH) rawScore += 1;
  if (/[a-z]/.test(trimmed) && /[A-Z]/.test(trimmed)) rawScore += 1;
  if (/[0-9]/.test(trimmed)) rawScore += 1;
  if (/[^a-zA-Z0-9]/.test(trimmed) || trimmed.length >= 12) rawScore += 1;

  if (COMMON_WEAK_PASSWORDS.has(trimmed.toLowerCase()) || trimmed.length < MIN_PASSWORD_LENGTH) {
    rawScore = Math.min(rawScore, 1);
  }

  const score = Math.max(0, Math.min(4, rawScore)) as 0 | 1 | 2 | 3 | 4;
  const labels: PasswordStrengthResult['label'][] = [
    'Too weak',
    'Weak',
    'Fair',
    'Strong',
    'Very strong',
  ];

  return {
    valid: errors.length === 0,
    score,
    label: labels[score],
    errors,
  };
}

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;

/**
 * Allows only safe root-relative paths, http(s) URLs, or base64 raster images.
 * Explicitly blocks javascript:, vbscript:, data:text/html, and data:image/svg+xml.
 */
export function isSafeImageDataOrUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  if (trimmed.toLowerCase().startsWith('data:')) {
    return SAFE_DATA_IMAGE_RE.test(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}

export const MAX_ANNOUNCEMENT_FILE_BYTES = 350 * 1024;

const BLOCKED_FILE_EXT_RE =
  /\.(html?|svgz?|xhtml|js|mjs|cjs|ts|tsx|jsx|exe|bat|cmd|sh|ps1|vbs|msi|dll|scr|jar|php)$/i;

const SAFE_DATA_ANNOUNCEMENT_FILE_RE =
  /^data:(application\/(pdf|zip|x-zip-compressed|msword|vnd\.openxmlformats-officedocument\.[a-z0-9.]+|vnd\.ms-(excel|powerpoint))|text\/(plain|csv)|image\/(jpeg|jpg|png|webp|gif));base64,[a-zA-Z0-9+/=]+$/i;

export function isSafeAnnouncementFileUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('data:')) {
    return trimmed.length <= 550000 && SAFE_DATA_ANNOUNCEMENT_FILE_RE.test(trimmed);
  }
  return trimmed.length <= 500 && isSafeHttpUrl(trimmed);
}

export function validateAnnouncementFile(file: {
  name: string;
  size: number;
  type?: string;
}): { ok: boolean; error?: string; normalizedMime?: string } {
  const cleanName = (file.name || '').trim();
  if (!cleanName || file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (BLOCKED_FILE_EXT_RE.test(cleanName)) {
    return {
      ok: false,
      error: 'Executable, HTML, and SVG files are blocked for security. Upload PDF, Office, CSV, TXT, ZIP, or raster images.',
    };
  }
  if (file.size > MAX_ANNOUNCEMENT_FILE_BYTES) {
    return {
      ok: false,
      error: 'File exceeds the 350 KB direct upload limit. Upload large files to Drive and attach via Link instead.',
    };
  }

  const lowerName = cleanName.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const extMimeMap: Array<[RegExp, string]> = [
    [/\.pdf$/, 'application/pdf'],
    [/\.txt$/, 'text/plain'],
    [/\.csv$/, 'text/csv'],
    [/\.zip$/, 'application/zip'],
    [/\.doc$/, 'application/msword'],
    [/\.docx$/, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    [/\.xls$/, 'application/vnd.ms-excel'],
    [/\.xlsx$/, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    [/\.ppt$/, 'application/vnd.ms-powerpoint'],
    [/\.pptx$/, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    [/\.(jpg|jpeg)$/, 'image/jpeg'],
    [/\.png$/, 'image/png'],
    [/\.webp$/, 'image/webp'],
    [/\.gif$/, 'image/gif'],
  ];

  const allowedMimes = new Set(extMimeMap.map(([, m]) => m).concat(['application/x-zip-compressed']));
  let resolvedMime = allowedMimes.has(mime) ? mime : '';
  if (!resolvedMime) {
    const matched = extMimeMap.find(([re]) => re.test(lowerName));
    if (matched) resolvedMime = matched[1];
  }
  if (!resolvedMime) {
    return {
      ok: false,
      error: 'Unsupported file type. Allowed: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, CSV, TXT, ZIP, or JPG/PNG/WebP/GIF.',
    };
  }
  return { ok: true, normalizedMime: resolvedMime };
}

export function formatFileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '1 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export interface MagicByteValidationResult {
  ok: boolean;
  mime?: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  error?: string;
}

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Validates binary magic bytes of an uploaded image to stop spoofed MIME types
 * and block active content such as SVG or executable payloads.
 */
export function validateImageMagicBytes(
  bytes: Uint8Array,
  fileName: string,
  fileSizeBytes: number
): MagicByteValidationResult {
  if (fileSizeBytes <= 0) {
    return { ok: false, error: 'Selected image file is empty.' };
  }
  if (fileSizeBytes > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, error: 'Image file is too large. Please select an image under 10 MB.' };
  }

  const lowerName = (fileName || '').toLowerCase();
  if (lowerName.endsWith('.svg') || lowerName.endsWith('.svgz') || lowerName.endsWith('.html') || lowerName.endsWith('.htm')) {
    return { ok: false, error: 'SVG and HTML files are not allowed. Please upload a JPG, PNG, WebP, or GIF image.' };
  }

  if (bytes.length < 12) {
    return { ok: false, error: 'Unsupported or corrupted image file.' };
  }

  // Check if text starts with '<' (e.g. disguised SVG/HTML)
  let firstNonWs = 0;
  while (firstNonWs < bytes.length && (bytes[firstNonWs] === 0x20 || bytes[firstNonWs] === 0x09 || bytes[firstNonWs] === 0x0a || bytes[firstNonWs] === 0x0d)) {
    firstNonWs += 1;
  }
  if (bytes[firstNonWs] === 0x3c) {
    return { ok: false, error: 'SVG and HTML content cannot be uploaded as an image.' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, mime: 'image/png' };
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { ok: true, mime: 'image/gif' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, mime: 'image/webp' };
  }

  return { ok: false, error: 'Please upload a valid JPG, PNG, WebP, or GIF image.' };
}

interface ThrottleRecord {
  failures: number;
  lockedUntil: number;
  lastAttempt: number;
}

/**
 * Progressive client-side cooldown throttle for login forms (supplements
 * Firebase Auth's server-side auth/too-many-requests protection).
 */
export class LoginThrottle {
  private readonly records = new Map<string, ThrottleRecord>();
  private readonly windowMs = 15 * 60 * 1000;

  private normalizeKey(scope: string, identifier: string): string {
    return `${scope}:${identifier.trim().toLowerCase() || 'unknown'}`;
  }

  private getCooldownMs(failures: number): number {
    if (failures >= 10) return 5 * 60 * 1000;
    if (failures >= 8) return 2 * 60 * 1000;
    if (failures >= 5) return 30 * 1000;
    return 0;
  }

  check(scope: string, identifier: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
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
        retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      };
    }

    return { allowed: true, retryAfterSec: 0 };
  }

  recordFailure(scope: string, identifier: string, now = Date.now()): { locked: boolean; retryAfterSec: number; failures: number } {
    const key = this.normalizeKey(scope, identifier);
    const existing = this.records.get(key);
    const expired = existing && now - existing.lastAttempt > this.windowMs && existing.lockedUntil <= now;
    const failures = !existing || expired ? 1 : existing.failures + 1;
    const cooldownMs = this.getCooldownMs(failures);
    const lockedUntil = cooldownMs > 0 ? now + cooldownMs : 0;

    this.records.set(key, {
      failures,
      lockedUntil,
      lastAttempt: now,
    });

    return {
      locked: cooldownMs > 0,
      retryAfterSec: cooldownMs > 0 ? Math.ceil(cooldownMs / 1000) : 0,
      failures,
    };
  }

  recordSuccess(scope: string, identifier: string): void {
    this.records.delete(this.normalizeKey(scope, identifier));
  }
}

export const sharedLoginThrottle = new LoginThrottle();

export function redactEmail(email?: string | null): string {
  if (!email || typeof email !== 'string') return 'unknown';
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return 'redacted';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export type SecurityEventType =
  | 'auth.login_success'
  | 'auth.login_failed'
  | 'auth.login_throttled'
  | 'auth.access_denied'
  | 'auth.logout'
  | 'auth.idle_timeout'
  | 'auth.password_changed'
  | 'auth.password_reset_requested'
  | 'admin.student_created'
  | 'admin.staff_created'
  | 'admin.staff_updated'
  | 'admin.staff_removed'
  | 'data.access_error';

const SENSITIVE_META_KEYS = /password|token|secret|credential|authorization|cookie|email|apikey/i;

export function sanitizeSecurityMeta(meta?: Record<string, unknown>): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!meta) return clean;
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_META_KEYS.test(k)) continue;
    if (typeof v === 'string') {
      clean[k] = v.slice(0, 120);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      clean[k] = v;
    }
  }
  return clean;
}

export function logSecurityEvent(
  event: SecurityEventType,
  meta?: Record<string, unknown>
): void {
  const isDev =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
  if (!isDev) return;

  const entry = {
    ts: new Date().toISOString(),
    event,
    ...sanitizeSecurityMeta(meta),
  };
  if (event.includes('failed') || event.includes('denied') || event.includes('throttled') || event.includes('error')) {
    console.warn('[security]', JSON.stringify(entry));
  } else {
    console.info('[security]', JSON.stringify(entry));
  }
}

export function sanitizeFormAnswerValue(val: string | string[] | number, maxLen = 4000): string | string[] | number {
  if (typeof val === 'string') {
    return val.slice(0, maxLen);
  }
  if (Array.isArray(val)) {
    return val.slice(0, 50).map((item) => String(item).slice(0, 300));
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  return '';
}

export interface TypedAnswerValidationResult {
  valid: boolean;
  normalized?: string | string[] | number;
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMBER_RE = /^-?\d+(\.\d+)?$/;
const PHONE_CHARS_RE = /^[+\d\s\-()]+$/;

/**
 * Strictly enforces the configured form question data type (number, email, phone, url, date, text, choice, rating).
 */
export function validateFormAnswerByType(
  question: {
    type: string;
    label: string;
    required?: boolean;
    options?: string[];
    scaleMax?: number;
  },
  value: unknown
): TypedAnswerValidationResult {
  const label = question.label || 'this field';

  if (question.type === 'section') {
    return { valid: true };
  }

  if (question.type === 'checkboxes') {
    const arr = Array.isArray(value)
      ? value.map((v) => String(v).trim()).filter(Boolean)
      : typeof value === 'string' && value.trim()
      ? value.split(',').map((v) => v.trim()).filter(Boolean)
      : [];
    if (question.required && arr.length === 0) {
      return { valid: false, error: `Please select at least one option for "${label}".` };
    }
    return { valid: true, normalized: arr.slice(0, 50) };
  }

  const rawStr = value === undefined || value === null ? '' : String(value).trim();

  if (!rawStr) {
    if (question.required) {
      return { valid: false, error: `Please answer the required question: "${label}".` };
    }
    return { valid: true, normalized: '' };
  }

  switch (question.type) {
    case 'number': {
      if (!NUMBER_RE.test(rawStr)) {
        return { valid: false, error: `Please enter numbers only for "${label}".` };
      }
      const parsed = Number(rawStr);
      if (!Number.isFinite(parsed)) {
        return { valid: false, error: `Please enter a valid number for "${label}".` };
      }
      return { valid: true, normalized: parsed };
    }
    case 'linear_rating': {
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
    case 'email': {
      if (!EMAIL_RE.test(rawStr)) {
        return { valid: false, error: `Please enter a valid email address for "${label}".` };
      }
      return { valid: true, normalized: rawStr.toLowerCase().slice(0, 180) };
    }
    case 'phone': {
      const digitsOnly = rawStr.replace(/\D/g, '');
      if (!PHONE_CHARS_RE.test(rawStr) || digitsOnly.length < 7 || digitsOnly.length > 15) {
        return { valid: false, error: `Please enter a valid phone number (7–15 digits) for "${label}".` };
      }
      return { valid: true, normalized: rawStr.slice(0, 32) };
    }
    case 'url':
    case 'file_upload': {
      if (!isSafeHttpUrl(rawStr)) {
        return { valid: false, error: `Please enter a valid http:// or https:// link for "${label}".` };
      }
      return { valid: true, normalized: rawStr.slice(0, 500) };
    }
    case 'date': {
      if (Number.isNaN(new Date(rawStr).getTime())) {
        return { valid: false, error: `Please choose a valid date for "${label}".` };
      }
      return { valid: true, normalized: rawStr.slice(0, 40) };
    }
    case 'long_answer':
      return { valid: true, normalized: rawStr.slice(0, 4000) };
    default:
      return { valid: true, normalized: rawStr.slice(0, 1000) };
  }
}

/**
 * Formats an ISO timestamp into local YYYY-MM-DDTHH:mm for <input type="datetime-local">
 * so editing assignment dates never shifts by timezone offset.
 */
export function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Generates a strong password using Web Crypto (uppercase, lowercase, digits)
 * guaranteed to satisfy validatePasswordStrength().
 */
export function generateStrongPassword(length = 12): string {
  const safeLen = Math.max(MIN_PASSWORD_LENGTH, Math.min(32, Math.floor(length)));
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const bytes = new Uint32Array(safeLen);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Secure random generator is unavailable in this environment.');
  }

  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
  ];
  for (let i = 3; i < safeLen; i += 1) {
    chars.push(all[bytes[i] % all.length]);
  }
  // Fisher-Yates shuffle with CSPRNG bytes
  const shuffleBytes = new Uint32Array(chars.length);
  globalThis.crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}
