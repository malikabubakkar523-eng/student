import mongoose from 'mongoose';

const formSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    bannerUrl: { type: String },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' },
    batchName: { type: String, default: 'All Batches' },
    allowMultipleResponses: { type: Boolean, default: false },
    restrictToAssigned: { type: Boolean, default: false },
    opensAt: { type: String },
    closesAt: { type: String },
    isProjectProposalForm: { type: Boolean, default: false },
    linkedAssignmentId: { type: String },
    questions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString() },
    createdBy: { type: String, default: '' },
  },
  { timestamps: false, versionKey: false }
);

formSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Form = mongoose.model('Form', formSchema);
