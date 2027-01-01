import mongoose from 'mongoose';

const formResponseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    formId: { type: String, required: true, index: true },
    respondentUid: { type: String, default: '' },
    respondentName: { type: String, required: true },
    respondentEmail: { type: String, default: '' },
    studentId: { type: String, default: '' },
    answers: { type: mongoose.Schema.Types.Mixed, default: {} },
    convertedAssignmentId: { type: String },
    submittedAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

formResponseSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const FormResponse = mongoose.model('FormResponse', formResponseSchema);
