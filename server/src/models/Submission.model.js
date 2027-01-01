import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    assignmentId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    studentUid: { type: String, default: '' },
    studentName: { type: String, default: '' },
    projectTitle: { type: String, required: true },
    projectDescription: { type: String, default: '' },
    githubUrl: { type: String, default: '' },
    liveUrl: { type: String, default: '' },
    comments: { type: String, default: '' },
    attachments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    submittedAt: { type: String, required: true },
    isLate: { type: Boolean, default: false },
    version: { type: Number, required: true, default: 1 },
    versions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    evaluationStatus: {
      type: String,
      enum: ['pending_review', 'reviewed', 'approved', 'revision_requested'],
      default: 'pending_review',
    },
    marks: { type: Number },
    rubricScores: { type: mongoose.Schema.Types.Mixed },
    feedback: { type: String, default: '' },
    evaluatedAt: { type: String },
    evaluatedBy: { type: String },
    checked: { type: Boolean, default: false },
    checkedAt: { type: String },
    checkedBy: { type: String },
  },
  { timestamps: false, versionKey: false }
);

submissionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Submission = mongoose.model('Submission', submissionSchema);
