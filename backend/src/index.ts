import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { StoryRepository } from './infrastructure/story-repository';
import { StoryService } from './application/story-service';
import { StoryController } from './interfaces/controllers/story-controller';
import { authMiddleware, requireRole, auditLogger } from './interfaces/middlewares/auth';
import { createMcpServer } from './interfaces/mcp/mcp-handler';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

// CORS configuration - support custom headers like X-Role, X-User
app.use(
  cors({
    origin: '*',
    allowedHeaders: ['Content-Type', 'X-Role', 'X-User'],
  })
);

app.use(express.json());

// Initialize Repository and Service
const storyRepo = new StoryRepository();
const storyService = new StoryService(storyRepo);
const storyController = new StoryController(storyService);

// -------------------------------------------------------------
// MCP Server SSE Transport Routes
// -------------------------------------------------------------
const mcpServer = createMcpServer(storyService);
const mcpTransports = new Map<string, SSEServerTransport>();

app.get('/api/mcp/sse', async (req, res) => {
  const sessionId = Math.random().toString(36).substring(7);
  console.log(`[MCP SSE] New connection session: ${sessionId}`);
  
  const transport = new SSEServerTransport(`/api/mcp/message?sessionId=${sessionId}`, res);
  mcpTransports.set(sessionId, transport);
  
  req.on('close', () => {
    console.log(`[MCP SSE] Connection closed for session: ${sessionId}`);
    mcpTransports.delete(sessionId);
  });
  
  await mcpServer.connect(transport);
});

app.post('/api/mcp/message', async (req, res) => {
  const sessionId = req.query.sessionId as string;
  if (!sessionId) {
    return res.status(400).json({ error: 'Missing sessionId query parameter' });
  }
  
  const transport = mcpTransports.get(sessionId);
  if (!transport) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  await transport.handlePostMessage(req, res);
});

// -------------------------------------------------------------
// REST API Routes
// -------------------------------------------------------------
// Apply general auth and logging to REST APIs
app.use('/api/stories', authMiddleware, auditLogger);

// Create story
app.post('/api/stories', storyController.create);

// List stories
app.get('/api/stories', storyController.list);

// Get story detail by ID
app.get('/api/stories/:id', storyController.getById);

// Update story fields (Human only)
app.put('/api/stories/:id', requireRole(['human']), storyController.update);

// Review story (Human only)
app.post('/api/stories/:id/review', requireRole(['human']), storyController.review);

// Update status (Agent or Human)
app.post('/api/stories/:id/status', storyController.updateStatus);

// Submit execution logs (Agent only)
app.post('/api/stories/:id/execute', requireRole(['agent']), storyController.submitExecution);

// Get change history audit log
app.get('/api/stories/:id/history', storyController.getHistory);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Start Server
app.listen(port, () => {
  console.log(`===============================================`);
  console.log(` ABM Backend running on port: ${port}`);
  console.log(` REST APIs base: http://localhost:${port}/api`);
  console.log(` MCP Server SSE endpoint: http://localhost:${port}/api/mcp/sse`);
  console.log(`===============================================`);
});
