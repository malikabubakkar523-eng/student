import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ['assignment', 'submission', 'deadline', 'announcement', 'grade', 'revision', 'form', 'session'],
      default: 'announcement',
    },
    recipientRole: { type: String, enum: ['all', 'teacher', 'student'], default: 'all' },
    recipientId: { type: String },
    recipientUid: { type: String },
    actorUid: { type: String },
    targetId: { type: String },
    read: { type: Boolean, default: false },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

notificationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Notification = mongoose.model('Notification', notificationSchema);
