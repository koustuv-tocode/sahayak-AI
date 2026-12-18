import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDatabase, isMongoConnected } from './config/db.js';
import { resolveWorkspaceUser } from './middleware/authMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import reportRoutes from './routes/reportRoutes.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));
app.use(resolveWorkspaceUser);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'RetailMind AI API',
    mongoConnected: isMongoConnected(),
    aiConfigured: Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/reports', reportRoutes);

connectDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`[RetailMind API] Listening on http://localhost:${PORT}`);
  });
});
