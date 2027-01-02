import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const activeSessionSchema = new mongoose.Schema(
  {
    sid: { type: String, required: true },
    deviceLabel: { type: String, default: 'Unknown Device' },
    browser: { type: String, default: 'Browser' },
    os: { type: String, default: 'Device' },
    deviceType: { type: String, enum: ['desktop', 'mobile', 'tablet'], default: 'desktop' },
    ip: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
    lastActiveAt: { type: String, default: () => new Date().toISOString() },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    previousPasswordHashes: { type: [String], default: [], select: false },
    displayName: { type: String, required: true, trim: true },
    photoUrl: { type: String, default: '' },
    role: { type: String, enum: ['teacher', 'student'], required: true, default: 'student' },
    profileCompleted: { type: Boolean, default: false },
    studentDocId: { type: String, default: '' },
    emailVerified: { type: Boolean, default: true },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorPinHash: { type: String, default: '', select: false },
    twoFactorUpdatedAt: { type: String, default: '' },
    passwordChangedAt: { type: String, default: '' },
    activeSessions: { type: [activeSessionSchema], default: [] },
    resetCodeHash: { type: String, select: false },
    resetCodeExpiresAt: { type: String, default: '' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

userSchema.methods.comparePassword = function comparePassword(plainText) {
  return bcrypt.compare(plainText, this.passwordHash);
};

userSchema.methods.compareTwoFactorPin = function compareTwoFactorPin(pinDigits) {
  if (!this.twoFactorPinHash) return Promise.resolve(false);
  return bcrypt.compare(String(pinDigits || ''), this.twoFactorPinHash);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.passwordHash;
    delete ret.previousPasswordHashes;
    delete ret.twoFactorPinHash;
    delete ret.resetCodeHash;
    const count = Array.isArray(ret.activeSessions) ? ret.activeSessions.length : 0;
    ret.activeSessionCount = count;
    delete ret.activeSessions;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
