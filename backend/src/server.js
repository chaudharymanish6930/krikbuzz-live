import 'dotenv/config';
import http from 'node:http';
import cors from 'cors';
import express from 'express';
import authRoutes from './routes/auth.js';
import { createMatchRouter } from './routes/matches.js';
import predictionsRoutes from './routes/predictions.js';
import { createChatRouter } from './routes/chat.js';
import { createMatchHub } from './ws/hub.js';
import { requireAuth, requireRole } from './middleware/auth.js';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

const server = http.createServer(app);
const hub = createMatchHub(server);

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'krikbuzz-live-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/matches', createMatchRouter(hub));
app.use('/api/matches', predictionsRoutes);
app.use('/api/matches', createChatRouter(hub));

app.get('/api/admin/ping', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ ok: true, adminId: req.user.id });
});

const port = Number(process.env.PORT || 4000);
server.listen(port, () => {
  console.log(`Backend + WS listening on http://localhost:${port}`);
});