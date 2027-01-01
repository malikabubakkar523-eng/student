import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import portalCrudRoutes from './modules/crud/portalCrud.routes.js';
import portalRoutes from './modules/portal/portal.routes.js';

const app = express();

const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:3000';
app.use(
  cors({
    origin: allowedOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '6mb' }));
app.use(morgan('dev'));

app.get('/api/v1/health', (_req, res) => {
  res.json({ ok: true, service: 'smit-edu-server' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/portal', portalRoutes);
app.use('/api/v1', portalCrudRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
