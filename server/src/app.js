import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { db as defaultDb } from './db/database.js';
import { errorHandler } from './utils/errors.js';
import { createAuthRouter } from './routes/auth.js';
import { createUsersRouter } from './routes/users.js';
import { createPreferencesRouter } from './routes/preferences.js';
import { createMatchingRouter } from './routes/matching.js';
import { createLocalitiesRouter } from './routes/localities.js';
import { createPropertiesRouter } from './routes/properties.js';
import { createEnquiriesRouter } from './routes/enquiries.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { createDashboardsRouter } from './routes/dashboards.js';

export function createApp(db = defaultDb, { enableLogging = true } = {}) {
  const app = express();

  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.includes('*') ? true : allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (enableLogging) {
    app.use(morgan('dev'));
  }

  app.use('/uploads', express.static(env.uploadDir));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'settle-smart-api',
      database: 'json-relational-store',
      routingProvider: env.routingApiKey ? 'openrouteservice' : 'fallback_distance_estimate',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/users', createUsersRouter(db));
  app.use('/api/preferences', createPreferencesRouter(db));
  app.use('/api/matching', createMatchingRouter(db));
  app.use('/api/localities', createLocalitiesRouter(db));
  app.use('/api/properties', createPropertiesRouter(db));
  app.use('/api/enquiries', createEnquiriesRouter(db));
  app.use('/api/notifications', createNotificationsRouter(db));
  app.use('/api/dashboards', createDashboardsRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}
