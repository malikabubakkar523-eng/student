import mongoose from 'mongoose';

const syncStateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'portal' },
    version: { type: Number, required: true, default: 1 },
    lastResource: { type: String, default: '' },
    lastAction: { type: String, default: '' },
    lastId: { type: String, default: '' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: false, versionKey: false }
);

syncStateSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.key;
    return ret;
  },
});

export const SyncState = mongoose.model('SyncState', syncStateSchema);
