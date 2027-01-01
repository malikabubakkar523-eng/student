import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { StaffAdmin } from '../../models/StaffAdmin.model.js';
import { Student } from '../../models/Student.model.js';
import { User } from '../../models/User.model.js';
import { isBootstrappedAdminEmail, signAuthToken } from '../../middlewares/auth.middleware.js';
import { AppError } from '../../utils/AppError.js';
import { resolveRequestPortalOrigin } from '../../utils/requestOrigin.js';
import { sendSuccess } from '../../utils/responseHandler.js';
import {
  isSmtpConfigured,
  sendCredentialsEmail,
  sendPasswordResetOtpEmail,
} from '../../services/mail.service.js';

function makeUid(prefix = 'usr') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export async function login(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      throw new AppError('Email and password are required.', 400);
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signAuthToken(user);
    return sendSuccess(res, { token, account: user.toJSON() });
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

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid admin email or password.', 401);
    }

    const staff = await StaffAdmin.findOne({ email, status: 'active' });
    const isAllowed = user.role === 'teacher' || Boolean(staff) || isBootstrappedAdminEmail(email);
    if (!isAllowed) {
      throw new AppError('Access denied. This account does not have faculty/admin privileges.', 403);
    }

    if (user.role !== 'teacher') {
      user.role = 'teacher';
      user.profileCompleted = true;
      await user.save();
    }

    const token = signAuthToken(user);
    return sendSuccess(res, { token, account: user.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const studentProfile = req.user.studentDocId
      ? await Student.findOne({ id: req.user.studentDocId })
      : await Student.findOne({ email: req.user.email });
    return sendSuccess(res, {
      account: req.user.toJSON(),
      studentProfile: studentProfile ? studentProfile.toJSON() : null,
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

    const user = await User.findOne({ uid: req.user.uid }).select('+passwordHash');
    if (!user || !(await user.comparePassword(currentPassword))) {
      throw new AppError('Current password is incorrect.', 401);
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date().toISOString();
    await user.save();
    return sendSuccess(res, { updated: true });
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

    const user = await User.findOne({ email });
    if (!user) {
      throw new AppError(`No login account found for ${email}.`, 404);
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date().toISOString();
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

    const user = await User.findOne({ email }).select('+resetCodeHash');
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

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetCodeHash = undefined;
    user.resetCodeExpiresAt = '';
    user.updatedAt = new Date().toISOString();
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

    let user = await User.findOne({ email });
    const passwordHash = await bcrypt.hash(password, 10);

    if (user) {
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
