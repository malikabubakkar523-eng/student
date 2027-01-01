import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    category: { type: String, enum: ['general', 'deadline', 'event', 'urgent'], default: 'general' },
    batchName: { type: String, default: 'All Batches' },
    status: { type: String, enum: ['draft', 'scheduled', 'published', 'archived'], default: 'published' },
    scheduledFor: { type: String },
    publishedAt: { type: String },
    formId: { type: String },
    formTitle: { type: String },
    formUrl: { type: String },
    imageUrl: { type: String },
    attachments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    links: { type: [mongoose.Schema.Types.Mixed], default: [] },
    authorName: { type: String, required: true },
    createdBy: { type: String, default: '' },
  },
  { timestamps: false, versionKey: false }
);

announcementSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export const Announcement = mongoose.model('Announcement', announcementSchema);
