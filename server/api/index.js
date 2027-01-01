import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';

export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (err) {
    console.error('[vercel-db-error]', err?.message || err);
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Database connection failed',
    });
  }
  return app(req, res);
}
