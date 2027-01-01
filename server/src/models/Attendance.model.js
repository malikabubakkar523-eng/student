import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, default: '' },
    studentEmail: { type: String, default: '', lowercase: true, trim: true },
    batchId: { type: String, default: '' },
    batchName: { type: String, required: true },
    attendanceDate: { type: String, required: true, index: true }, // YYYY-MM-DD
    status: { type: String, enum: ['present', 'absent', 'leave'], required: true, default: 'present' },
    remarks: { type: String, default: '' },
    markedBy: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

attendanceSchema.index({ studentId: 1, attendanceDate: 1 }, { unique: true });

attendanceSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Attendance = mongoose.model('Attendance', attendanceSchema);
