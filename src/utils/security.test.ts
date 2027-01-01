import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateStrongPassword,
  isSafeHttpUrl,
  isSafeImageDataOrUrl,
  LoginThrottle,
  redactEmail,
  sanitizeFormAnswerValue,
  sanitizeSecurityMeta,
  toLocalDateTimeInput,
  validateFormAnswerByType,
  validateImageMagicBytes,
  validatePasswordStrength,
} from './security';

test('validatePasswordStrength rejects weak, short, and common passwords', () => {
  assert.equal(validatePasswordStrength('123456').valid, false);
  assert.equal(validatePasswordStrength('short1A').valid, false);
  assert.equal(validatePasswordStrength('alllowercase1').valid, false);
  assert.equal(validatePasswordStrength('ALLUPPERCASE1').valid, false);
  assert.equal(validatePasswordStrength('NoNumbersHere').valid, false);
  assert.equal(validatePasswordStrength('Password123').valid, false);
});

test('validatePasswordStrength accepts strong mixed passwords', () => {
  const res = validatePasswordStrength('Smit#Batch5!2026');
  assert.equal(res.valid, true);
  assert.ok(res.score >= 3);
  assert.equal(res.errors.length, 0);
});

test('isSafeHttpUrl allows only http and https protocols', () => {
  assert.equal(isSafeHttpUrl('https://github.com/smit-edu/project'), true);
  assert.equal(isSafeHttpUrl('http://example.com/demo'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeHttpUrl('ftp://files.example.com'), false);
});

test('isSafeImageDataOrUrl allows compressed raster base64 & safe URLs while blocking SVG XSS', () => {
  assert.equal(isSafeImageDataOrUrl('/assets/hero.jpg'), true);
  assert.equal(isSafeImageDataOrUrl('//evil.example/x.png'), false);
  assert.equal(isSafeImageDataOrUrl('https://images.example.com/banner.webp'), true);
  assert.equal(isSafeImageDataOrUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeImageDataOrUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageDataOrUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+'), false);
  assert.equal(isSafeImageDataOrUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageDataOrUrl('javascript:alert(1)'), false);
});

test('validateImageMagicBytes accepts genuine JPEG/PNG/GIF/WebP and rejects SVG/spoofed files', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(validateImageMagicBytes(jpeg, 'photo.jpg', 1024).ok, true);

  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(validateImageMagicBytes(png, 'avatar.png', 1024).ok, true);

  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
  assert.equal(validateImageMagicBytes(gif, 'anim.gif', 1024).ok, true);

  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(validateImageMagicBytes(webp, 'banner.webp', 1024).ok, true);

  const svg = new TextEncoder().encode('  <svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.equal(validateImageMagicBytes(svg, 'disguised.png', svg.length).ok, false);

  const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(validateImageMagicBytes(exe, 'shell.jpg', 1024).ok, false);

  assert.equal(validateImageMagicBytes(jpeg, 'huge.jpg', 15 * 1024 * 1024).ok, false);
});

test('LoginThrottle progressively locks after repeated failures and resets on success', () => {
  const throttle = new LoginThrottle();
  const base = 1_000_000;
  for (let i = 0; i < 4; i++) {
    const fail = throttle.recordFailure('student', 'user@example.com', base + i * 1000);
    assert.equal(fail.locked, false);
  }
  const fifth = throttle.recordFailure('student', 'user@example.com', base + 5000);
  assert.equal(fifth.locked, true);
  assert.equal(fifth.retryAfterSec, 30);

  const blocked = throttle.check('student', 'user@example.com', base + 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec > 0);

  const afterWait = throttle.check('student', 'user@example.com', base + 40_000);
  assert.equal(afterWait.allowed, true);

  throttle.recordSuccess('student', 'user@example.com');
  assert.equal(throttle.check('student', 'user@example.com', base + 40_000).allowed, true);
});

test('redactEmail and sanitizeSecurityMeta strip PII and secrets', () => {
  assert.equal(redactEmail('bilal.ahmed@students.smit.edu'), 'bi***@students.smit.edu');
  assert.equal(redactEmail('a@b.com'), 'a***@b.com');
  assert.equal(redactEmail(''), 'unknown');

  const safe = sanitizeSecurityMeta({
    role: 'student',
    password: 'secret!',
    token: 'abc',
    email: 'leak@example.com',
    apiKey: 'xyz',
    count: 3,
  });
  assert.deepEqual(safe, { role: 'student', count: 3 });
});

test('sanitizeFormAnswerValue caps lengths and filters non-finite numbers', () => {
  assert.equal((sanitizeFormAnswerValue('x'.repeat(5000)) as string).length, 4000);
  assert.equal((sanitizeFormAnswerValue(['a', 'b', 'c'], 10) as string[]).length, 3);
  assert.equal(sanitizeFormAnswerValue(Number.NaN), '');
  assert.equal(sanitizeFormAnswerValue(42), 42);
});

test('validateFormAnswerByType strictly enforces number, email, phone, url, and rating types', () => {
  assert.equal(validateFormAnswerByType({ type: 'number', label: 'Roll No', required: true }, 'abc').valid, false);
  assert.equal(validateFormAnswerByType({ type: 'number', label: 'Roll No', required: true }, '1204').normalized, 1204);
  assert.equal(validateFormAnswerByType({ type: 'number', label: 'Score', required: true }, '92.5').normalized, 92.5);
  assert.equal(validateFormAnswerByType({ type: 'email', label: 'Email', required: true }, 'not-an-email').valid, false);
  assert.equal(validateFormAnswerByType({ type: 'email', label: 'Email', required: true }, 'User@SMIT.edu').normalized, 'user@smit.edu');
  assert.equal(validateFormAnswerByType({ type: 'phone', label: 'Phone', required: true }, 'abc123').valid, false);
  assert.equal(validateFormAnswerByType({ type: 'phone', label: 'Phone', required: true }, '+92 300 1234567').valid, true);
  assert.equal(validateFormAnswerByType({ type: 'url', label: 'GitHub', required: true }, 'javascript:alert(1)').valid, false);
  assert.equal(validateFormAnswerByType({ type: 'url', label: 'GitHub', required: true }, 'https://github.com/test').valid, true);
  assert.equal(validateFormAnswerByType({ type: 'linear_rating', label: 'Rate', scaleMax: 5 }, '7').valid, false);
  assert.equal(validateFormAnswerByType({ type: 'linear_rating', label: 'Rate', scaleMax: 5 }, '4').normalized, 4);
  assert.equal(toLocalDateTimeInput('invalid'), '');
  assert.match(toLocalDateTimeInput('2026-06-15T10:30:00.000Z'), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});

test('generateStrongPassword always produces valid strong passwords of requested length', () => {
  for (let i = 0; i < 10; i += 1) {
    const pw = generateStrongPassword(12);
    assert.equal(pw.length, 12);
    const check = validatePasswordStrength(pw);
    assert.equal(check.valid, true);
    assert.ok(check.score >= 3);
  }
  assert.equal(generateStrongPassword(4).length, 8);
});
