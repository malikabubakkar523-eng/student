import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true },
    photoUrl: { type: String, default: '' },
    role: { type: String, enum: ['teacher', 'student'], required: true, default: 'student' },
    profileCompleted: { type: Boolean, default: false },
    studentDocId: { type: String, default: '' },
    emailVerified: { type: Boolean, default: true },
    resetCodeHash: { type: String, select: false },
    resetCodeExpiresAt: { type: String, default: '' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

userSchema.methods.comparePassword = function comparePassword(plainText) {
  return bcrypt.compare(plainText, this.passwordHash);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.passwordHash;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
