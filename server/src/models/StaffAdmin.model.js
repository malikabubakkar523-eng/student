import mongoose from 'mongoose';

const staffAdminSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    uid: { type: String, default: '' },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    staffRole: { type: String, enum: ['admin', 'co_instructor', 'assistant'], default: 'co_instructor' },
    title: { type: String, default: 'Instructor' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    isOwner: { type: Boolean, default: false },
    addedBy: { type: String, default: 'System' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

staffAdminSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const StaffAdmin = mongoose.model('StaffAdmin', staffAdminSchema);
