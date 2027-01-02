import crypto from 'node:crypto';
import { emitPortalChange } from '../../services/realtime.service.js';
import { sendSuccess } from '../../utils/responseHandler.js';
import { AppError } from '../../utils/AppError.js';

export function makeId(prefix = 'rec') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

export function createCrudHandlers(Model, prefix, resourceName = prefix) {
  return {
    list: async (_req, res, next) => {
      try {
        const items = await Model.find({});
        return sendSuccess(res, items.map((d) => d.toJSON()));
      } catch (err) {
        return next(err);
      }
    },
    upsert: async (req, res, next) => {
      try {
        const payload = { ...req.body };
        const id = req.params.id || payload.id || makeId(prefix);
        payload.id = id;
        const doc = await Model.findOneAndUpdate({ id }, payload, {
          new: true,
          upsert: true,
          runValidators: true,
        });
        await emitPortalChange({ resource: resourceName, action: 'upsert', id });
        return sendSuccess(res, doc.toJSON());
      } catch (err) {
        return next(err);
      }
    },
    remove: async (req, res, next) => {
      try {
        const deleted = await Model.findOneAndDelete({ id: req.params.id });
        if (!deleted) {
          return next(new AppError('Record not found.', 404));
        }
        await emitPortalChange({ resource: resourceName, action: 'delete', id: req.params.id });
        return sendSuccess(res, { id: req.params.id, deleted: true });
      } catch (err) {
        return next(err);
      }
    },
  };
}
