import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import assistantRoutes from './modules/assistant/assistant.routes.js';
import portalCrudRoutes from './modules/crud/portalCrud.routes.js';
import portalRoutes from './modules/portal/portal.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');
const clientIndexHtml = path.join(clientDistDir, 'index.html');

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '6mb' }));
app.use((req, res, next) => {
  if (req.path.includes('/events') || req.path.includes('/assistant')) return next();
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(acceptEncoding)) return next();

  const origJson = res.json.bind(res);
  res.json = (body) => {
    const serialized = JSON.stringify(body);
    if (!serialized || serialized.length < 1024 || res.headersSent) {
      return origJson(body);
    }
    zlib.gzip(serialized, { level: 6 }, (err, compressed) => {
      if (err || res.headersSent) {
        return origJson(body);
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.send(compressed);
    });
    return res;
  };
  return next();
});
app.use(morgan('dev'));

app.get('/api/v1/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'smit-edu-server',
    dbState: mongoose.connection.readyState,
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/assistant', assistantRoutes);
app.use('/api/v1/portal', portalRoutes);
app.use('/api/v1', portalCrudRoutes);

app.use('/api', notFoundHandler);

if (fs.existsSync(clientDistDir)) {
  app.use(
    express.static(clientDistDir, {
      setHeaders(res, filePath) {
        if (filePath.endsWith(`${path.sep}index.html`) || filePath.endsWith('/index.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`) || filePath.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
  app.get('*', (req, res) => {
    if (
      req.path.startsWith('/assets/') ||
      /\.(js|mjs|css|map|png|jpe?g|webp|svg|ico|woff2?|json)$/i.test(req.path)
    ) {
      return res.status(404).type('text/plain').send('Asset not found');
    }
    if (fs.existsSync(clientIndexHtml)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.sendFile(clientIndexHtml);
    }
    return res.status(404).send('Client build not found. Run npm run build.');
  });
}

app.use(errorHandler);

export default app;
