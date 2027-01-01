import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    projectName: { type: String, default: '' },
    summary: { type: String, default: '' },
    instructions: { type: String, default: '' },
    requirements: { type: [String], default: [] },
    course: { type: String, default: '' },
    batchId: { type: String, required: true },
    batchName: { type: String, default: '' },
    targetStudentIds: { type: [String], default: [] },
    projectType: { type: String, default: 'Web Project' },
    startAt: { type: String, required: true },
    deadlineAt: { type: String, required: true },
    presentationAt: { type: String, default: '' },
    timezone: { type: String, default: 'Asia/Karachi' },
    maxMarks: { type: Number, required: true, default: 100 },
    rubric: { type: [mongoose.Schema.Types.Mixed], default: [] },
    allowedFileTypes: { type: [String], default: [] },
    maxFileSizeMb: { type: Number, default: 25 },
    requireGithub: { type: Boolean, default: true },
    requireLiveUrl: { type: Boolean, default: false },
    attachments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    latePolicy: { type: String, enum: ['allow_late', 'reject_late'], default: 'allow_late' },
    allowResubmission: { type: Boolean, default: true },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' },
    assignmentMode: { type: String, enum: ['class', 'form_proposal'], default: 'class' },
    sourceFormId: { type: String, default: '' },
    sourceResponseId: { type: String, default: '' },
    createdBy: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

assignmentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Assignment = mongoose.model('Assignment', assignmentSchema);
