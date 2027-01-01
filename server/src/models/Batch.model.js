import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true },
    course: { type: String, required: true, trim: true },
    instructorName: { type: String, default: '' },
    term: { type: String, default: '' },
    session: { type: String, default: '' },
    schedule: { type: String, default: '' },
    room: { type: String, default: '' },
    meetingUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: false, versionKey: false }
);

batchSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Batch = mongoose.model('Batch', batchSchema);
