import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    uid: { type: String, default: '' },
    studentId: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    fatherName: { type: String, default: '' },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    whatsapp: { type: String, default: '' },
    course: { type: String, required: true, default: 'Web & Mobile App Development' },
    batchId: { type: String, default: '' },
    batchName: { type: String, required: true },
    batchNumber: { type: String, default: '5' },
    session: { type: String, default: '' },
    gender: { type: String, default: '' },
    city: { type: String, default: '' },
    address: { type: String, default: '' },
    bio: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    status: { type: String, enum: ['active', 'inactive', 'graduated'], default: 'active' },
    profileCompleted: { type: Boolean, default: false },
    enrolledAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

studentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Student = mongoose.model('Student', studentSchema);
