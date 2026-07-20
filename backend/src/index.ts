import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { randomUUID } from 'crypto';
import path from 'path';
import fs from 'fs';
import cron from 'node-cron';
import { nanoid } from 'nanoid';
import promClient from 'prom-client';

import { StoryRepository } from './infrastructure/story-repository';
import { StoryService } from './application/story-service';
import { StoryController } from './interfaces/controllers/story-controller';
import { AuthController } from './interfaces/controllers/auth-controller';
import { SprintController } from './interfaces/controllers/sprint-controller';
import { NotificationController } from './interfaces/controllers/notification-controller';
import { ApprovalService } from './application/approval-service';
import { ApprovalController } from './interfaces/controllers/approval-controller';
import { ExecutionService } from './application/execution-service';
import { ExecutionController } from './interfaces/controllers/execution-controller';
import { ReportService } from './application/report-service';
import { ReportController } from './interfaces/controllers/report-controller';
import { ProjectController } from './interfaces/controllers/project-controller';
import { authMiddleware, requireRole, auditLogger } from './interfaces/middlewares/auth';
import { asyncHandler, errorHandler } from './interfaces/middlewares/error-handler';
import { createMcpServer } from './interfaces/mcp/mcp-handler';
import { eventBus, StoryEvent } from './domain/events';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { logger } from './infrastructure/logger';
import { AnalyticsRepository } from './infrastructure/analytics-repository';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

// ============================================================
// Epic 1.3: Body size limit + JSON parser
// ============================================================
app.use(express.json({ limit: '256kb' }));

// ============================================================
// Epic 1.2: Helmet security headers
// ============================================================
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));

// ============================================================
// Epic 1.2: CORS whitelist
// ============================================================
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Role', 'X-User'],
    credentials: true,
  })
);

// ============================================================
// Epic 9.3: Prometheus metrics
// ============================================================
const httpDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5],
});
const storiesCounter = new promClient.Counter({
  name: 'stories_total',
  help: 'Total stories by status and type',
  labelNames: ['status', 'type'],
});
const mcpToolCounter = new promClient.Counter({
  name: 'mcp_tool_calls_total',
  help: 'Total MCP tool calls',
  labelNames: ['tool', 'status'],
});
promClient.register.setDefaultLabels({ app: 'abm-backend' });

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    httpDuration.labels(req.method, req.route?.path || req.path, String(res.statusCode)).observe(duration);
  });
  next();
});

// ============================================================
// Epic 1.3: Rate limiting
// ============================================================
const writeLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });
const readLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false });

// ============================================================
// Dependency injection
// ============================================================
const storyRepo = new StoryRepository();
const analyticsRepo = new AnalyticsRepository();
const storyService = new StoryService(storyRepo);
const storyController = new StoryController(storyService);
const authController = new AuthController();
const sprintController = new SprintController(storyService);
const notificationController = new NotificationController(storyService);
const approvalService = new ApprovalService(analyticsRepo);
const approvalController = new ApprovalController(approvalService);
const executionService = new ExecutionService(analyticsRepo);
const executionController = new ExecutionController(executionService);
const reportService = new ReportService(analyticsRepo);
const reportController = new ReportController(reportService);
const projectController = new ProjectController(storyService);

// ============================================================
// Auth routes (Epic 1.1)
// ============================================================
app.post('/api/auth/token', asyncHandler(authController.token));
app.get('/api/auth/me', authMiddleware, asyncHandler(authController.me));

// ============================================================
// Epic 9.3: Metrics endpoint
// ============================================================
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

// Health checks (Epic 9.2)
app.get('/health', (req, res) => res.json({ status: 'healthy', timestamp: new Date().toISOString() }));
app.get('/health/ready', async (req, res) => {
  try {
    const { prisma } = await import('./infrastructure/db');
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready', db: 'up', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'not_ready', db: 'down', error: (err as Error).message });
  }
});

// ============================================================
// MCP Server SSE Transport (Epic 8.2: agentId passthrough)
// ============================================================
const mcpServer = createMcpServer(storyService);

interface McpSession {
  transport: SSEServerTransport;
  timeout: ReturnType<typeof setTimeout>;
}
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const mcpTransports = new Map<string, McpSession>();

function clearMcpSession(sessionId: string) {
  const session = mcpTransports.get(sessionId);
  if (!session) return;
  clearTimeout(session.timeout);
  mcpTransports.delete(sessionId);
  logger.info('MCP session cleared', { sessionId });
}

function refreshMcpSessionTimer(sessionId: string) {
  const session = mcpTransports.get(sessionId);
  if (!session) return;
  clearTimeout(session.timeout);
  session.timeout = setTimeout(() => {
    try { session.transport.close?.(); } catch {}
    clearMcpSession(sessionId);
  }, SESSION_TIMEOUT_MS);
}

app.get('/api/mcp/sse', async (req, res) => {
  const sessionId = randomUUID();
  logger.info('MCP SSE new connection', { sessionId });
  const transport = new SSEServerTransport(`/api/mcp/message?sessionId=${sessionId}`, res);
  mcpTransports.set(sessionId, { transport, timeout: setTimeout(() => clearMcpSession(sessionId), SESSION_TIMEOUT_MS) });
  req.on('close', () => clearMcpSession(sessionId));
  await mcpServer.connect(transport);
});

app.post('/api/mcp/message', async (req, res) => {
  const sessionId = req.query.sessionId as string;
  if (!sessionId) return res.status(400).json({ error: 'Missing sessionId' });
  const session = mcpTransports.get(sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found or expired' });
  refreshMcpSessionTimer(sessionId);
  await session.transport.handlePostMessage(req, res);
});

// ============================================================
// REST API Routes
// ============================================================
app.use('/api/stories', authMiddleware, auditLogger);
app.use('/api/sprints', authMiddleware, auditLogger);
app.use('/api/notifications', authMiddleware, auditLogger);
app.use('/api/approvals', authMiddleware, auditLogger);
app.use('/api/executions', authMiddleware, auditLogger);
app.use('/api/reports', authMiddleware, auditLogger);

// ============================================================
// Epic 4.1: SSE story stream — MUST be registered before /:id routes
// so that `GET /api/stories/stream` is not swallowed by `:id = "stream"`.
// ============================================================
app.get('/api/stories/stream', authMiddleware, (req: any, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ user: req.user, role: req.role })}\n\n`);

  // Heartbeat every 30s
  const heartbeat = setInterval(() => {
    res.write(`:heartbeat ${Date.now()}\n\n`);
  }, 30000);

  const listener = (event: StoryEvent) => {
    res.write(`event: ${event.type}\nid: ${nanoid()}\ndata: ${JSON.stringify(event)}\n\n`);
  };
  eventBus.subscribe(listener);

  req.on('close', () => {
    clearInterval(heartbeat);
    eventBus.off('story:event', listener);
  });
});

// Story CRUD
app.post('/api/stories', writeLimiter, asyncHandler(storyController.create));
app.get('/api/stories', readLimiter, asyncHandler(storyController.list));
app.get('/api/stories/export', readLimiter, requireRole(['human']), asyncHandler(storyController.export));
app.get('/api/stories/:id', asyncHandler(storyController.getById));
app.put('/api/stories/:id', requireRole(['human']), writeLimiter, asyncHandler(storyController.update));
app.post('/api/stories/:id/review', requireRole(['human']), writeLimiter, asyncHandler(storyController.review));
app.post('/api/stories/bulk/review', requireRole(['human']), writeLimiter, asyncHandler(storyController.bulkReview));
app.post('/api/stories/:id/status', writeLimiter, asyncHandler(storyController.updateStatus));
app.post('/api/stories/:id/execute', requireRole(['agent']), writeLimiter, asyncHandler(storyController.submitExecution));
app.get('/api/stories/:id/history', asyncHandler(storyController.getHistory));
app.patch('/api/stories/:id/criteria/:index', writeLimiter, asyncHandler(storyController.toggleCriterion));
app.post('/api/stories/:id/tags', writeLimiter, asyncHandler(storyController.attachTag));
app.delete('/api/stories/:id/tags/:tagId', writeLimiter, asyncHandler(storyController.detachTag));

// Sprint CRUD (human only for write)
app.get('/api/sprints', asyncHandler(sprintController.list));
app.post('/api/sprints', requireRole(['human']), writeLimiter, asyncHandler(sprintController.create));
app.put('/api/sprints/:id', requireRole(['human']), writeLimiter, asyncHandler(sprintController.update));

// ============================================================
// Projects — multi-project support
// ============================================================
app.use('/api/projects', authMiddleware, auditLogger);
app.get('/api/projects', readLimiter, asyncHandler(projectController.list));
app.get('/api/projects/:id', readLimiter, asyncHandler(projectController.getById));
app.get('/api/projects/by-key/:key', readLimiter, asyncHandler(projectController.getByKey));
app.post('/api/projects', requireRole(['human']), writeLimiter, asyncHandler(projectController.create));
app.put('/api/projects/:id', requireRole(['human']), writeLimiter, asyncHandler(projectController.update));
app.delete('/api/projects/:id', requireRole(['human']), writeLimiter, asyncHandler(projectController.archive));

// Tags (requires auth, added to /api mount above is not applied; use explicit middleware)
app.get('/api/tags', authMiddleware, readLimiter, asyncHandler(async (req, res) => {
  res.json(await storyService.listTags());
}));

// Notifications
app.get('/api/notifications', asyncHandler(notificationController.list));
app.patch('/api/notifications/:id/read', asyncHandler(notificationController.markRead));

// ============================================================
// Epic S1: Approval Center — 审批中心
// ============================================================
app.get('/api/approvals/pending', readLimiter, requireRole(['human']), asyncHandler(approvalController.getPending));
app.get('/api/approvals/sla-trend', readLimiter, requireRole(['human']), asyncHandler(approvalController.getSlaTrend));
app.get('/api/approvals/my-history', readLimiter, asyncHandler(approvalController.getMyHistory));

// ============================================================
// Epic S2: Execution Center — 执行日志中心
// ============================================================
app.get('/api/executions', readLimiter, asyncHandler(executionController.list));
app.get('/api/executions/agents/summary', readLimiter, asyncHandler(executionController.getAgentSummary));
app.get('/api/executions/:id', readLimiter, asyncHandler(executionController.getById));

// ============================================================
// Epic S3: Report Center — 报表中心
// ============================================================
app.get('/api/reports/overview', readLimiter, asyncHandler(reportController.getOverview));

// ============================================================
// Epic 4.2: Cron — SLA notifications (every 5 min)
// The notification recipient is configurable via ABM_SLA_NOTIFY_USER env,
// defaulting to 'admin-developer' for backward compatibility.
// ============================================================
const SLA_NOTIFY_USER = process.env.ABM_SLA_NOTIFY_USER || 'admin-developer';
cron.schedule('*/5 * * * *', async () => {
  try {
    const { stories } = await storyService.listStories({ status: 'PENDING_REVIEW', pageSize: 1000 });
    const now = Date.now();
    for (const story of stories) {
      const ageMin = (now - new Date(story.createdAt).getTime()) / 60000;
      if (story.priority === 'P0' && ageMin > 15) {
        await storyRepo.createNotification({
          userId: SLA_NOTIFY_USER, type: 'P0_SLA',
          title: `P0 需求待审批超时: STORY-${story.id}`,
          body: `P0 需求「${story.title}」已等待 ${Math.round(ageMin)} 分钟，请立即审批。`,
          payload: { storyId: story.id, ageMinutes: Math.round(ageMin) },
        });
      } else if (ageMin > 60) {
        await storyRepo.createNotification({
          userId: SLA_NOTIFY_USER, type: 'PENDING_REVIEW_SLA',
          title: `需求待审批超时: STORY-${story.id}`,
          body: `需求「${story.title}」已等待 ${Math.round(ageMin)} 分钟。`,
          payload: { storyId: story.id, ageMinutes: Math.round(ageMin) },
        });
      }
    }
  } catch (err) {
    logger.error('Cron SLA check failed', { error: (err as Error).message });
  }
});

// Centralized error handler
app.use(errorHandler);

// ============================================================
// Serve built frontend (production mode) — replaces nginx.
// The Vite build outputs to ../public relative to dist/, so the
// backend can serve the SPA + assets on the same port as the API.
// ============================================================
const publicDir = path.join(__dirname, '..', 'public');
if (fs.existsSync(path.join(publicDir, 'index.html'))) {
  app.use(
    express.static(publicDir, {
      maxAge: '1y',
      index: false,
      setHeaders: (res, filePath) => {
        // HTML should never be cached aggressively (SPA shell)
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );

  // SPA fallback: any non-API GET request returns index.html
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/metrics') ||
      req.path.startsWith('/health')
    ) {
      return next();
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  logger.info(`Serving frontend from ${publicDir}`);
} else {
  logger.info('No built frontend found in ../public — API-only mode.');
  logger.info('Run "npm run build --prefix frontend" to build the dashboard.');
}

app.listen(port, () => {
  logger.info(`ABM Backend running on port: ${port}`, {
    restApi: `http://localhost:${port}/api`,
    mcpSse: `http://localhost:${port}/api/mcp/sse`,
    metrics: `http://localhost:${port}/metrics`,
  });
});
