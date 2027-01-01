import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    campusName: { type: String, default: 'SMIT Edu — Batch 5 Portal' },
    academicTerm: { type: String, default: 'Batch 5 · Sir Tatheer (2026–2027)' },
    timezone: { type: String, default: 'Asia/Karachi' },
    defaultLatePolicy: { type: String, enum: ['allow_late', 'reject_late'], default: 'allow_late' },
    defaultMaxFileMb: { type: Number, default: 25 },
    autoNotifyStudents: { type: Boolean, default: true },
    defaultAllowResubmission: { type: Boolean, default: true },
    autoBackupEnabled: { type: Boolean, default: false },
    lastBackupAt: { type: String },
    portalNotice: { type: String, default: '' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

settingsSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.key;
    return ret;
  },
});

export const Settings = mongoose.model('Settings', settingsSchema);
