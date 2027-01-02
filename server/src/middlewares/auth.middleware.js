import jwt from 'jsonwebtoken';
import { User } from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';

export const BOOTSTRAPPED_ADMIN_EMAILS = ['shaheer.dev.ali@gmail.com'];

export function isBootstrappedAdminEmail(email) {
  if (!email) return false;
  const norm = String(email).trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.includes(norm);
}

export function signAuthToken(user) {
  const secret = process.env.JWT_SECRET || 'smit-edu-wma-b5-dev-jwt-secret-change-in-prod';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ uid: user.uid, role: user.role, email: user.email }, secret, { expiresIn });
}

export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return next();
    const token = header.slice(7).trim();
    if (!token) return next();

    const secret = process.env.JWT_SECRET || 'smit-edu-wma-b5-dev-jwt-secret-change-in-prod';
    const payload = jwt.verify(token, secret);
    const user = await User.findOne({ uid: payload.uid });
    if (user) {
      req.user = user;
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

    const secret = process.env.JWT_SECRET || 'smit-edu-wma-b5-dev-jwt-secret-change-in-prod';
    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch {
      return next(new AppError('Invalid or expired session. Please sign in again.', 401));
    }

    const user = await User.findOne({ uid: payload.uid });
    if (!user) {
      return next(new AppError('User account not found.', 401));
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
