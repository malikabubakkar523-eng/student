import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['lecture', 'workshop', 'presentation', 'office_hours'], default: 'lecture' },
    batchId: { type: String },
    batchName: { type: String, required: true },
    startAt: { type: String, required: true },
    endAt: { type: String, required: true },
    meetingUrl: { type: String },
    linkedAssignmentId: { type: String },
    linkedFormId: { type: String },
    resources: { type: [mongoose.Schema.Types.Mixed], default: [] },
    presenterStudentId: { type: String },
    presenterStudentName: { type: String },
    presenterProjectTitle: { type: String },
    presenterGithubUrl: { type: String },
    presenterLiveUrl: { type: String },
    evaluationNote: { type: String },
    evaluationMarks: { type: Number },
    status: { type: String, enum: ['scheduled', 'waiting', 'live', 'completed'], default: 'scheduled' },
    createdBy: { type: String, default: '' },
  },
  { timestamps: false, versionKey: false }
);

sessionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Session = mongoose.model('Session', sessionSchema);
