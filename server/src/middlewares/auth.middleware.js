import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';

export const BOOTSTRAPPED_ADMIN_EMAILS = ['shaheer.dev.ali@gmail.com'];

export function isBootstrappedAdminEmail(email) {
  if (!email) return false;
  const norm = String(email).trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.includes(norm);
}

function getJwtSecret() {
  return process.env.JWT_SECRET || 'smit-edu-wma-b5-dev-jwt-secret-change-in-prod';
}

export function signAuthToken(user, sid = '') {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const payload = { uid: user.uid, role: user.role, email: user.email, purpose: 'access' };
  if (sid) payload.sid = sid;
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function signTwoFactorChallengeToken(user, portal = 'student') {
  const jti = crypto.randomBytes(8).toString('hex');
  return jwt.sign(
    {
      uid: user.uid,
      email: user.email,
      portal: portal === 'teacher' ? 'teacher' : 'student',
      purpose: '2fa_challenge',
      jti,
    },
    getJwtSecret(),
    { expiresIn: '5m' }
  );
}

export function verifyTwoFactorChallengeToken(token) {
  const payload = jwt.verify(String(token || ''), getJwtSecret());
  if (!payload || payload.purpose !== '2fa_challenge' || !payload.uid) {
    throw new AppError('Invalid verification challenge.', 401);
  }
  return payload;
}

export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return next();
    const token = header.slice(7).trim();
    if (!token) return next();

    const payload = jwt.verify(token, getJwtSecret());
    if (payload.purpose && payload.purpose !== 'access') return next();
    const user = await User.findOne({ uid: payload.uid });
    if (user) {
      if (payload.sid && Array.isArray(user.activeSessions) && user.activeSessions.length > 0) {
        const match = user.activeSessions.find((s) => s.sid === payload.sid);
        if (!match) return next();
      }
      req.user = user;
      req.sessionId = payload.sid || '';
    }
    return next();
  } catch {
    return next();
  }
}

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
    const token = bearerToken || queryToken;
    if (!token) {
      return next(new AppError('Authentication required.', 401));
    }

    let payload;
    try {
      payload = jwt.verify(token, getJwtSecret());
    } catch {
      return next(new AppError('Invalid or expired session. Please sign in again.', 401));
    }
    if (payload.purpose && payload.purpose !== 'access') {
      return next(new AppError('Complete 2-Step Verification before accessing your account.', 401));
    }

    const user = await User.findOne({ uid: payload.uid });
    if (!user) {
      return next(new AppError('User account not found.', 401));
    }

    if (payload.sid) {
      const sessions = Array.isArray(user.activeSessions) ? user.activeSessions : [];
      const active = sessions.find((s) => s.sid === payload.sid);
      if (!active) {
        return next(new AppError('This device session was signed out. Please sign in again.', 401));
      }
      const lastMs = new Date(active.lastActiveAt || 0).getTime();
      if (Date.now() - lastMs > 5 * 60 * 1000) {
        active.lastActiveAt = new Date().toISOString();
        User.updateOne(
          { uid: user.uid, 'activeSessions.sid': payload.sid },
          { $set: { 'activeSessions.$.lastActiveAt': active.lastActiveAt } }
        ).catch(() => {});
      }
      req.sessionId = payload.sid;
    } else {
      req.sessionId = '';
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireTeacher(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (req.user.role !== 'teacher' && !isBootstrappedAdminEmail(req.user.email)) {
    return next(new AppError('Teacher or administrator privileges required.', 403));
  }
  return next();
}
