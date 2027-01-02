import { SyncState } from '../models/SyncState.model.js';

const sseClients = new Set();
let memoryVersion = 0;

/**
 * Subscribe an HTTP response to real-time portal Server-Sent Events (SSE).
 */
export function subscribeSseClient(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const client = {
    res,
    role: req.user?.role || 'student',
    uid: req.user?.uid || '',
  };
  sseClients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, version: memoryVersion, ts: Date.now() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
}

/**
 * Read the current authoritative portal sync version from MongoDB.
 */
export async function getPortalSyncState() {
  const doc = await SyncState.findOne({ key: 'portal' }).lean();
  if (!doc) {
    return {
      version: memoryVersion || 0,
      lastResource: '',
      lastAction: '',
      lastId: '',
      updatedAt: '',
    };
  }
  if (doc.version > memoryVersion) {
    memoryVersion = doc.version;
  }
  return {
    version: doc.version,
    lastResource: doc.lastResource || '',
    lastAction: doc.lastAction || '',
    lastId: doc.lastId || '',
    updatedAt: doc.updatedAt || '',
  };
}

/**
 * Atomically bump the portal sync version in MongoDB and push an instant SSE event to all connected clients.
 */
export async function emitPortalChange({ resource = '', action = 'upsert', id = '' } = {}) {
  const updatedAt = new Date().toISOString();
  let version = memoryVersion + 1;
  try {
    const doc = await SyncState.findOneAndUpdate(
      { key: 'portal' },
      {
        $inc: { version: 1 },
        $set: {
          lastResource: resource,
          lastAction: action,
          lastId: String(id || ''),
          updatedAt,
        },
      },
      { new: true, upsert: true }
    ).lean();
    if (doc?.version) {
      version = doc.version;
    }
  } catch (err) {
    console.warn('[realtime] Failed to persist sync version:', err?.message || err);
  }

  memoryVersion = Math.max(memoryVersion, version);
  const payload = JSON.stringify({
    version: memoryVersion,
    resource,
    action,
    id: String(id || ''),
    updatedAt,
  });

  for (const client of sseClients) {
    try {
      client.res.write(`event: portal-update\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }

  return memoryVersion;
}
