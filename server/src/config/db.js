import mongoose from 'mongoose';

let pendingConnection = null;

/**
 * Connect to MongoDB Atlas using MONGODB_URI (non-fatal if unconfigured/offline).
 */
export async function connectDB() {
  mongoose.set('strictQuery', true);
  mongoose.set('bufferCommands', false);

  if (mongoose.connection.readyState === 1) {
    return true;
  }
  if (pendingConnection) {
    await pendingConnection;
    return mongoose.connection.readyState === 1;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('<username>') || uri.includes('<cluster>')) {
    console.warn('[db] MONGODB_URI is not configured — starting server without database connection.');
    return false;
  }

  pendingConnection = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    })
    .then(() => {
      console.log(`[db] Connected to MongoDB: ${mongoose.connection.name}`);
      return true;
    })
    .catch((err) => {
      console.warn(`[db] MongoDB unavailable (${err.message}) — server running in offline DB mode.`);
      return false;
    });

  try {
    return await pendingConnection;
  } finally {
    pendingConnection = null;
  }
}
