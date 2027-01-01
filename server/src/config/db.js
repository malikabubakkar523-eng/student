import mongoose from 'mongoose';

let pendingConnection = null;

/**
 * Connect to MongoDB Atlas using MONGODB_URI (serverless-safe connection reuse).
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (pendingConnection) {
    await pendingConnection;
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('<username>') || uri.includes('<cluster>')) {
    throw new Error('MONGODB_URI is not configured in environment variables');
  }

  mongoose.set('strictQuery', true);
  pendingConnection = mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
  try {
    await pendingConnection;
    console.log(`[db] Connected to MongoDB: ${mongoose.connection.name}`);
  } finally {
    pendingConnection = null;
  }
}
