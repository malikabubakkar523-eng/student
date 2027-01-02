import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { StaffAdmin } from '../../models/StaffAdmin.model.js';
import { Student } from '../../models/Student.model.js';
import { User } from '../../models/User.model.js';
import {
  isBootstrappedAdminEmail,
  signAuthToken,
  signTwoFactorChallengeToken,
  verifyTwoFactorChallengeToken,
} from '../../middlewares/auth.middleware.js';
import { AppError } from '../../utils/AppError.js';
import { resolveRequestPortalOrigin } from '../../utils/requestOrigin.js';
import { sendSuccess } from '../../utils/responseHandler.js';
import {
  isSmtpConfigured,
  sendCredentialsEmail,
  sendPasswordResetOtpEmail,
} from '../../services/mail.service.js';

const MAX_PASSWORD_HISTORY = 10;
const MAX_ACTIVE_SESSIONS = 20;
const PIN_16_RE = /^\d{16}$/;

function makeUid(prefix = 'usr') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function normalizePin(raw) {
  return String(raw || '').replace(/[\s-]/g, '');
}

function parseDeviceInfo(req) {
  const ua = String(req.headers['user-agent'] || '');
  const customLabel = String(req.body?.deviceLabel || '').trim().slice(0, 80);

  let deviceType = 'desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua)) deviceType = 'tablet';
  else if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) deviceType = 'mobile';

  let os = 'Unknown OS';
  if (/windows nt 10/i.test(ua)) os = 'Windows 10/11';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/iphone/i.test(ua)) os = 'iOS (iPhone)';
  else if (/ipad/i.test(ua)) os = 'iPadOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome\/|crios\//i.test(ua)) browser = 'Chrome';
  else if (/firefox\/|fxios\//i.test(ua)) browser = 'Firefox';
  else if (/safari\//i.test(ua)) browser = 'Safari';

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const rawIp = forwarded || req.ip || req.socket?.remoteAddress || '';
  const cleanIp = rawIp.replace(/^::ffff:/, '').slice(0, 45);

  const deviceLabel = customLabel || `${browser} on ${os}`;
  return { deviceLabel, browser, os, deviceType, ip: cleanIp };
}

async function registerSession(user, req) {
  const sid = crypto.randomBytes(12).toString('hex');
  const nowIso = new Date().toISOString();
  const info = parseDeviceInfo(req);
  const existing = Array.isArray(user.activeSessions) ? user.activeSessions : [];
  const nextSessions = [
    { sid, ...info, createdAt: nowIso, lastActiveAt: nowIso },
    ...existing,
  ].slice(0, MAX_ACTIVE_SESSIONS);
  user.activeSessions = nextSessions;
  await User.updateOne(
    { uid: user.uid },
    {
      $set: {
        activeSessions: nextSessions,
        role: user.role,
        profileCompleted: user.profileCompleted,
        updatedAt: nowIso,
      },
    }
  );
  return { sid, token: signAuthToken(user, sid) };
}

async function ensurePasswordNotReused(user, candidatePassword) {
  if (user.passwordHash && (await bcrypt.compare(candidatePassword, user.passwordHash))) {
    throw new AppError(
      'You cannot reuse your current password. Please choose a new password.',
      400
    );
  }
  const history = Array.isArray(user.previousPasswordHashes) ? user.previousPasswordHashes : [];
  for (const oldHash of history) {
    if (oldHash && (await bcrypt.compare(candidatePassword, oldHash))) {
      throw new AppError(
        'This password was already used before. For your security, choose a brand-new password.',
        400
      );
    }
  }
}

function recordPreviousPassword(user, oldHash) {
  if (!oldHash) return;
  const existing = Array.isArray(user.previousPasswordHashes) ? user.previousPasswordHashes : [];
  user.previousPasswordHashes = [oldHash, ...existing].slice(0, MAX_PASSWORD_HISTORY);
}

export async function login(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      throw new AppError('Email and password are required.', 400);
    }

    const user = await User.findOne({ email }).select('+passwordHash +twoFactorPinHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password.', 401);
    }

    if (user.twoFactorEnabled && user.twoFactorPinHash) {
      const challengeToken = signTwoFactorChallengeToken(user, 'student');
      const activeDeviceCount = Array.isArray(user.activeSessions) ? user.activeSessions.length : 0;
      return sendSuccess(res, {
        requiresTwoFactor: true,
        challengeToken,
        email: user.email,
        displayName: user.displayName,
        activeDeviceCount,
        hasOtherActiveDevices: activeDeviceCount > 0,
      });
    }

    const { token, sid } = await registerSession(user, req);
    return sendSuccess(res, { token, sessionId: sid, account: user.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function verifyTwoFactorLogin(req, res, next) {
  try {
    const challengeToken = String(req.body?.challengeToken || '').trim();
    const pin = normalizePin(req.body?.pin);
    if (!challengeToken) {
      throw new AppError('Verification session is missing. Please sign in with your email and password again.', 400);
    }
    if (!PIN_16_RE.test(pin)) {
      throw new AppError('Enter your exact 16-digit 2-Step Verification passcode.', 400);
    }

    let payload;
    try {
      payload = verifyTwoFactorChallengeToken(challengeToken);
    } catch {
      throw new AppError('2-Step Verification session expired. Please enter your email and password again.', 401);
    }

    const user = await User.findOne({ uid: payload.uid }).select('+twoFactorPinHash');
    if (!user || !user.twoFactorEnabled || !user.twoFactorPinHash) {
      throw new AppError('2-Step Verification is not active on this account.', 401);
    }

    if (payload.portal === 'teacher') {
      const staff = await StaffAdmin.findOne({ email: user.email, status: 'active' }).lean();
      const isAllowed = user.role === 'teacher' || Boolean(staff) || isBootstrappedAdminEmail(user.email);
      if (!isAllowed) {
        throw new AppError('Access denied. This account does not have faculty/admin privileges.', 403);
      }
      if (user.role !== 'teacher') {
        user.role = 'teacher';
        user.profileCompleted = true;
      }
    }

    const valid = await user.compareTwoFactorPin(pin);
    if (!valid) {
      throw new AppError('Incorrect 16-digit 2-Step Verification passcode. Sign-in blocked.', 401);
    }

    const { token, sid } = await registerSession(user, req);
    return sendSuccess(res, { token, sessionId: sid, account: user.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function loginWithTwoFactorPin(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const pin = normalizePin(req.body?.pin);
    if (!email || !PIN_16_RE.test(pin)) {
      throw new AppError('Enter your registered email and exact 16-digit 2-Step Verification passcode.', 400);
    }

    const user = await User.findOne({ email }).select('+twoFactorPinHash');
    if (!user || !user.twoFactorEnabled || !user.twoFactorPinHash) {
      throw new AppError('2-Step Verification passcode is not set up for this account.', 401);
    }

    const valid = await user.compareTwoFactorPin(pin);
    if (!valid) {
      throw new AppError('Invalid email or 16-digit 2-Step Verification passcode.', 401);
    }

    const { token, sid } = await registerSession(user, req);
    return sendSuccess(res, { token, sessionId: sid, account: user.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function resetPasswordWithTwoFactorPin(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const pin = normalizePin(req.body?.pin);
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !PIN_16_RE.test(pin) || newPassword.length < 8) {
      throw new AppError('Email, 16-digit 2-Step passcode, and a new password (8+ chars) are required.', 400);
    }

    const user = await User.findOne({ email }).select('+passwordHash +previousPasswordHashes +twoFactorPinHash');
    if (!user || !user.twoFactorEnabled || !user.twoFactorPinHash) {
      throw new AppError('2-Step Verification passcode is not enabled for this account.', 400);
    }

    const valid = await user.compareTwoFactorPin(pin);
    if (!valid) {
      throw new AppError('The 16-digit 2-Step Verification passcode is incorrect.', 401);
    }

    await ensurePasswordNotReused(user, newPassword);
    recordPreviousPassword(user, user.passwordHash);
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.passwordChangedAt = new Date().toISOString();
    user.updatedAt = user.passwordChangedAt;
    await user.save();

    return sendSuccess(res, { reset: true });
  } catch (err) {
    return next(err);
  }
}

export async function adminLogin(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      throw new AppError('Admin email and password are required.', 400);
    }

    const user = await User.findOne({ email }).select('+passwordHash +twoFactorPinHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid admin email or password.', 401);
    }

    const staff = await StaffAdmin.findOne({ email, status: 'active' }).lean();
    const isAllowed = user.role === 'teacher' || Boolean(staff) || isBootstrappedAdminEmail(email);
    if (!isAllowed) {
      throw new AppError('Access denied. This account does not have faculty/admin privileges.', 403);
    }

    if (user.twoFactorEnabled && user.twoFactorPinHash) {
      const challengeToken = signTwoFactorChallengeToken(user, 'teacher');
      const activeDeviceCount = Array.isArray(user.activeSessions) ? user.activeSessions.length : 0;
      return sendSuccess(res, {
        requiresTwoFactor: true,
        challengeToken,
        email: user.email,
        displayName: user.displayName,
        activeDeviceCount,
        hasOtherActiveDevices: activeDeviceCount > 0,
      });
    }

    if (user.role !== 'teacher') {
      user.role = 'teacher';
      user.profileCompleted = true;
    }

    const { token, sid } = await registerSession(user, req);
    return sendSuccess(res, { token, sessionId: sid, account: user.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function logoutSession(req, res, next) {
  try {
    if (req.sessionId && req.user) {
      await User.updateOne(
        { uid: req.user.uid },
        { $pull: { activeSessions: { sid: req.sessionId } } }
      );
    }
    return sendSuccess(res, { signedOut: true });
  } catch (err) {
    return next(err);
  }
}

export async function listSessions(req, res, next) {
  try {
    const sessions = Array.isArray(req.user.activeSessions) ? req.user.activeSessions : [];
    const formatted = sessions.map((s) => ({
      sid: s.sid,
      deviceLabel: s.deviceLabel || `${s.browser || 'Browser'} on ${s.os || 'Device'}`,
      browser: s.browser || 'Browser',
      os: s.os || 'Device',
      deviceType: s.deviceType || 'desktop',
      ip: s.ip || '',
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt || s.createdAt,
      isCurrent: Boolean(req.sessionId && s.sid === req.sessionId),
    }));
    return sendSuccess(res, {
      currentSid: req.sessionId || '',
      sessions: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

export async function revokeSession(req, res, next) {
  try {
    const sid = String(req.params?.sid || '').trim();
    if (!sid) {
      throw new AppError('Session ID is required.', 400);
    }
    await User.updateOne(
      { uid: req.user.uid },
      { $pull: { activeSessions: { sid } } }
    );
    return sendSuccess(res, { revoked: true, sid, wasCurrent: sid === req.sessionId });
  } catch (err) {
    return next(err);
  }
}

export async function revokeOtherSessions(req, res, next) {
  try {
    const currentSid = req.sessionId || '';
    if (!currentSid) {
      throw new AppError('Current session could not be identified. Sign out and back in first.', 400);
    }
    const existing = Array.isArray(req.user.activeSessions) ? req.user.activeSessions : [];
    const keep = existing.filter((s) => s.sid === currentSid);
    await User.updateOne(
      { uid: req.user.uid },
      { $set: { activeSessions: keep, updatedAt: new Date().toISOString() } }
    );
    return sendSuccess(res, { revokedOthers: Math.max(0, existing.length - keep.length) });
  } catch (err) {
    return next(err);
  }
}

export async function setupTwoFactorPin(req, res, next) {
  try {
    const pin = normalizePin(req.body?.pin);
    const confirmPin = normalizePin(req.body?.confirmPin ?? pin);
    const currentPassword = String(req.body?.currentPassword || '');
    const currentPin = normalizePin(req.body?.currentPin);

    if (!PIN_16_RE.test(pin)) {
      throw new AppError('Your 2-Step Verification passcode must be exactly 16 digits (0–9).', 400);
    }
    if (pin !== confirmPin) {
      throw new AppError('The two 16-digit passcodes do not match.', 400);
    }

    const user = await User.findOne({ uid: req.user.uid }).select('+passwordHash +twoFactorPinHash');
    if (!user) {
      throw new AppError('Account not found.', 404);
    }

    if (user.twoFactorEnabled && user.twoFactorPinHash) {
      const okByPin = currentPin && (await user.compareTwoFactorPin(currentPin));
      const okByPw = currentPassword && (await user.comparePassword(currentPassword));
      if (!okByPin && !okByPw) {
        throw new AppError('Enter your current password or existing 16-digit passcode to change 2-Step Verification.', 401);
      }
      if (await user.compareTwoFactorPin(pin)) {
        throw new AppError('Choose a new 16-digit passcode different from your current one.', 400);
      }
    }

    const nowIso = new Date().toISOString();
    user.twoFactorPinHash = await bcrypt.hash(pin, 10);
    user.twoFactorEnabled = true;
    user.twoFactorUpdatedAt = nowIso;
    user.updatedAt = nowIso;
    await user.save();

    return sendSuccess(res, {
      twoFactorEnabled: true,
      twoFactorUpdatedAt: nowIso,
      account: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function disableTwoFactorPin(req, res, next) {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const currentPin = normalizePin(req.body?.currentPin);
    const user = await User.findOne({ uid: req.user.uid }).select('+passwordHash +twoFactorPinHash');
    if (!user) {
      throw new AppError('Account not found.', 404);
    }
    const okByPw = currentPassword && (await user.comparePassword(currentPassword));
    const okByPin = currentPin && (await user.compareTwoFactorPin(currentPin));
    if (!okByPw && !okByPin) {
      throw new AppError('Enter your current password or 16-digit passcode to turn off 2-Step Verification.', 401);
    }

    const nowIso = new Date().toISOString();
    user.twoFactorEnabled = false;
    user.twoFactorPinHash = '';
    user.twoFactorUpdatedAt = nowIso;
    user.updatedAt = nowIso;
    await user.save();

    return sendSuccess(res, { twoFactorEnabled: false, account: user.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const rawStudent = req.user.studentDocId
      ? await Student.findOne({ id: req.user.studentDocId }).lean()
      : await Student.findOne({ email: req.user.email }).lean();
    let studentProfile = null;
    if (rawStudent) {
      const { _id, __v, ...rest } = rawStudent;
      studentProfile = rest;
    }
    return sendSuccess(res, {
      account: req.user.toJSON(),
      sessionId: req.sessionId || '',
      studentProfile,
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!currentPassword || newPassword.length < 8) {
      throw new AppError('Current password and a new password (8+ chars) are required.', 400);
    }

    const user = await User.findOne({ uid: req.user.uid }).select('+passwordHash +previousPasswordHashes');
    if (!user || !(await user.comparePassword(currentPassword))) {
      throw new AppError('Current password is incorrect.', 401);
    }

    await ensurePasswordNotReused(user, newPassword);
    recordPreviousPassword(user, user.passwordHash);
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.passwordChangedAt = new Date().toISOString();
    user.updatedAt = user.passwordChangedAt;
    await user.save();
    return sendSuccess(res, { updated: true, passwordChangedAt: user.passwordChangedAt });
  } catch (err) {
    return next(err);
  }
}

export async function adminResetPassword(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || newPassword.length < 8) {
      throw new AppError('Valid email and new password (8+ chars) are required.', 400);
    }
    if (isBootstrappedAdminEmail(email) && !isBootstrappedAdminEmail(req.user.email)) {
      throw new AppError('Only the primary owner can reset this administrator password.', 403);
    }

    const user = await User.findOne({ email }).select('+passwordHash +previousPasswordHashes');
    if (!user) {
      throw new AppError(`No login account found for ${email}.`, 404);
    }

    await ensurePasswordNotReused(user, newPassword);
    recordPreviousPassword(user, user.passwordHash);
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.passwordChangedAt = new Date().toISOString();
    user.updatedAt = user.passwordChangedAt;
    await user.save();

    const origin = resolveRequestPortalOrigin(req);
    const loginUrl = `${origin}${user.role === 'teacher' ? '/admin' : '/signin'}`;
    const mailResult = await sendCredentialsEmail({
      to: email,
      fullName: user.displayName,
      password: newPassword,
      role: user.role,
      loginUrl,
    }).catch(() => ({ sent: false }));

    return sendSuccess(res, { updated: true, email, emailSent: Boolean(mailResult?.sent) });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      throw new AppError('Email address is required.', 400);
    }
    if (!isSmtpConfigured()) {
      throw new AppError(
        'Gmail SMTP is not configured in server/.env yet. Ask your administrator to reset your password.',
        503
      );
    }

    const user = await User.findOne({ email });
    if (user) {
      const code = String(crypto.randomInt(100000, 999999));
      user.resetCodeHash = await bcrypt.hash(code, 8);
      user.resetCodeExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      await user.save();
      const origin = resolveRequestPortalOrigin(req);
      const portalUrl = `${origin}/reset-password?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
      await sendPasswordResetOtpEmail({
        to: email,
        fullName: user.displayName,
        code,
        portalUrl,
      });
    }

    return sendSuccess(res, { sent: true });
  } catch (err) {
    return next(err);
  }
}

export async function confirmPasswordReset(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !code || newPassword.length < 8) {
      throw new AppError('Email, 6-digit code, and new password (8+ chars) are required.', 400);
    }

    const user = await User.findOne({ email }).select('+passwordHash +previousPasswordHashes +resetCodeHash');
    if (!user || !user.resetCodeHash || !user.resetCodeExpiresAt) {
      throw new AppError('Invalid or expired reset code.', 400);
    }
    if (new Date(user.resetCodeExpiresAt).getTime() < Date.now()) {
      throw new AppError('Reset code has expired. Request a new code.', 400);
    }
    const valid = await bcrypt.compare(code, user.resetCodeHash);
    if (!valid) {
      throw new AppError('Invalid reset code.', 400);
    }

    await ensurePasswordNotReused(user, newPassword);
    recordPreviousPassword(user, user.passwordHash);
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetCodeHash = undefined;
    user.resetCodeExpiresAt = '';
    user.passwordChangedAt = new Date().toISOString();
    user.updatedAt = user.passwordChangedAt;
    await user.save();

    return sendSuccess(res, { reset: true });
  } catch (err) {
    return next(err);
  }
}

export async function provisionUser(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const displayName = String(req.body?.displayName || '').trim() || email.split('@')[0];
    const role = req.body?.role === 'teacher' ? 'teacher' : 'student';
    const studentDocId = String(req.body?.studentDocId || '');

    if (!email || password.length < 8) {
      throw new AppError('Valid email and password (8+ chars) are required.', 400);
    }

    let user = await User.findOne({ email }).select('+passwordHash +previousPasswordHashes');
    const passwordHash = await bcrypt.hash(password, 10);

    if (user) {
      if (user.passwordHash) recordPreviousPassword(user, user.passwordHash);
      user.passwordHash = passwordHash;
      user.displayName = displayName;
      user.role = role;
      if (studentDocId) user.studentDocId = studentDocId;
      user.updatedAt = new Date().toISOString();
      await user.save();
    } else {
      user = await User.create({
        uid: makeUid(role === 'teacher' ? 'tch' : 'stu'),
        email,
        passwordHash,
        displayName,
        role,
        profileCompleted: role === 'teacher',
        studentDocId,
      });
    }

    const origin = resolveRequestPortalOrigin(req);
    const loginUrl = `${origin}${role === 'teacher' ? '/admin' : '/signin'}`;
    const mailResult = await sendCredentialsEmail({
      to: email,
      fullName: displayName,
      password,
      role,
      loginUrl,
    }).catch(() => ({ sent: false }));

    return sendSuccess(res, { user: user.toJSON(), emailSent: Boolean(mailResult?.sent) }, 201);
  } catch (err) {
    return next(err);
  }
}
