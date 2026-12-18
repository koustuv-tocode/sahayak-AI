import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDatabase, getDatabaseStatus } from './config/db.js';
import { resolveWorkspaceUser } from './middleware/authMiddleware.js';
import {
  apiRateLimiter,
  buildCorsOptions,
  errorHandler,
  noSqlSanitizer,
  notFoundHandler,
} from './middleware/securityMiddleware.js';
import { getAiConfigurationStatus } from './services/aiService.js';
import authRoutes from './routes/authRoutes.js';
import retailerRoutes from './routes/retailerRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import reportRoutes from './routes/reportRoutes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use(noSqlSanitizer);
  app.use('/api', apiRateLimiter);
  app.use(resolveWorkspaceUser);

  app.get('/api/health', (_req, res) => {
    const db = getDatabaseStatus();
    const ai = getAiConfigurationStatus();
    res.json({
      status: 'ok',
      service: 'RetailMind AI API',
      mongoConnected: db.connected,
      database: db,
      aiConfigured: ai.configured,
      ai,
      demoMode: db.demoMode,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/retailers', retailerRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/reports', reportRoutes);

  app.use('/api/*', notFoundHandler);
  app.use(errorHandler);

  return app;
}

const isMainModule =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isMainModule) {
  const PORT = Number(process.env.PORT || 5000);
  const app = createApp();

  connectDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`[RetailMind API] Listening on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[RetailMind API] Fatal startup error:', err.message);
      process.exit(1);
    });
}
