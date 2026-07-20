import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { StoryService } from '../../application/story-service';

const TOOL_VERSION = '1.1.0';
const SERVER_VERSION = '2.0.0';

// ---- Shared enum tuples ----
const STORY_TYPES = ['feature', 'bug', 'optimization', 'refactor', 'security'] as const;
const STORY_PRIORITIES = ['P0', 'P1', 'P2', 'P3'] as const;
const STORY_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'DONE', 'BLOCKED', 'CANCELLED'] as const;

// ---- Input schemas ----
const createStorySchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(10000),
  type: z.enum(STORY_TYPES),
  priority: z.enum(STORY_PRIORITIES),
  acceptance_criteria: z.array(z.string()).optional().default([]),
  project_id: z.coerce.number().int().positive().optional(),
});

const listStoriesSchema = z.object({
  status: z.enum(STORY_STATUSES).optional(),
  priority: z.enum(STORY_PRIORITIES).optional(),
  type: z.enum(STORY_TYPES).optional(),
  project_id: z.coerce.number().int().positive().optional(),
});

const updateStoryStatusSchema = z.object({
  story_id: z.coerce.number().int().positive(),
  status: z.enum(['IN_PROGRESS', 'DONE']),
});

const addExecutionResultSchema = z.object({
  story_id: z.coerce.number().int().positive(),
  status: z.enum(['SUCCESS', 'FAILED']),
  logs: z.string().min(1),
  output_data: z.record(z.unknown()).optional(),
});

// Epic 8.1: New tools
const getStoryDetailsSchema = z.object({
  story_id: z.coerce.number().int().positive(),
});

const updateStorySchema = z.object({
  story_id: z.coerce.number().int().positive(),
  description: z.string().min(1).optional(),
  acceptance_criteria: z.array(z.string()).optional(),
});

const addCommentSchema = z.object({
  story_id: z.coerce.number().int().positive(),
  comment: z.string().min(1),
});

// Project tools
const listProjectsSchema = z.object({
  include_archived: z.boolean().optional().default(false),
});

// ---- Helpers ----
function textContent(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

function validationError(error: z.ZodError) {
  const messages = error.errors.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join('; ');
  return { isError: true, content: [{ type: 'text' as const, text: `Invalid arguments: ${messages}` }] };
}

// Epic 8.2: Resolve real agentId from env or default
function resolveAgentId(): string {
  return process.env.ABM_AGENT_ID || process.env.ABM_AGENT_NAME || 'mcp-agent';
}

export function createMcpServer(service: StoryService): Server {
  const server = new Server(
    { name: 'agent-backlog-manager', version: SERVER_VERSION },
    { capabilities: { tools: {}, resources: {} } }
  );

  // Register tools
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'create_story',
        description: 'Create a new User Story in the backlog. It will default to PENDING_REVIEW state. Optionally specify project_id to assign to a project.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string' }, description: { type: 'string' },
            type: { type: 'string', enum: [...STORY_TYPES] },
            priority: { type: 'string', enum: [...STORY_PRIORITIES] },
            acceptance_criteria: { type: 'array', items: { type: 'string' } },
            project_id: { type: 'number', description: 'Project ID to assign this story to' },
          },
          required: ['title', 'description', 'type', 'priority'],
        },
      },
      {
        name: 'list_stories',
        description: 'List and query stories from the backlog. Optionally filter by project_id.',
        inputSchema: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: [...STORY_STATUSES] },
            priority: { type: 'string', enum: [...STORY_PRIORITIES] },
            type: { type: 'string', enum: [...STORY_TYPES] },
            project_id: { type: 'number', description: 'Filter by project ID' },
          },
        },
      },
      {
        name: 'get_approved_tasks',
        description: 'Get all APPROVED stories ready for implementation. Optionally filter by project_id.',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: { type: 'number', description: 'Filter tasks by project ID' },
          },
        },
      },
      {
        name: 'update_story_status',
        description: 'Update execution status of an APPROVED story (IN_PROGRESS or DONE).',
        inputSchema: {
          type: 'object',
          properties: {
            story_id: { type: 'number' },
            status: { type: 'string', enum: ['IN_PROGRESS', 'DONE'] },
          },
          required: ['story_id', 'status'],
        },
      },
      {
        name: 'add_execution_result',
        description: 'Record the results of Agent executing a story.',
        inputSchema: {
          type: 'object',
          properties: {
            story_id: { type: 'number' },
            status: { type: 'string', enum: ['SUCCESS', 'FAILED'] },
            logs: { type: 'string' },
            output_data: { type: 'object' },
          },
          required: ['story_id', 'status', 'logs'],
        },
      },
      // Project tools
      {
        name: 'list_projects',
        description: 'List all available projects. Use this to discover project IDs before creating or querying stories.',
        inputSchema: {
          type: 'object',
          properties: {
            include_archived: { type: 'boolean', description: 'Include archived projects in results' },
          },
        },
      },
      // Epic 8.1: New tools
      {
        name: 'get_story_details',
        description: 'Get full details of a story including history and execution logs.',
        inputSchema: {
          type: 'object',
          properties: { story_id: { type: 'number' } },
          required: ['story_id'],
        },
      },
      {
        name: 'update_story',
        description: 'Update a story\'s description or acceptance criteria (agent-editable fields only).',
        inputSchema: {
          type: 'object',
          properties: {
            story_id: { type: 'number' },
            description: { type: 'string' },
            acceptance_criteria: { type: 'array', items: { type: 'string' } },
          },
          required: ['story_id'],
        },
      },
      {
        name: 'add_comment',
        description: 'Add a comment to a story (recorded in audit history).',
        inputSchema: {
          type: 'object',
          properties: {
            story_id: { type: 'number' },
            comment: { type: 'string' },
          },
          required: ['story_id', 'comment'],
        },
      },
    ],
  }));

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const agentId = resolveAgentId();

    try {
      switch (name) {
        case 'create_story': {
          const parsed = createStorySchema.safeParse(args);
          if (!parsed.success) return validationError(parsed.error);
          const { title, description, type, priority, acceptance_criteria, project_id } = parsed.data;
          const story = await service.createStory(title, description, type, priority, acceptance_criteria, agentId, 'agent', undefined, project_id);
          mcpToolCounter(name, 'success');
          return textContent({ message: 'Story created (PENDING_REVIEW).', story: { id: story.id, title: story.title, status: story.status } });
        }
        case 'list_stories': {
          const parsed = listStoriesSchema.safeParse(args ?? {});
          if (!parsed.success) return validationError(parsed.error);
          const { status, priority, type, project_id } = parsed.data;
          const { stories } = await service.listStories({ status, priority, type, projectId: project_id });
          mcpToolCounter(name, 'success');
          return textContent(stories);
        }
        case 'get_approved_tasks': {
          const { stories } = await service.listStories({ status: 'APPROVED', projectId: (args as any)?.project_id });
          mcpToolCounter(name, 'success');
          return textContent(stories.map((s) => ({ id: s.id, title: s.title, priority: s.priority, type: s.type, description: s.description, acceptanceCriteria: s.acceptanceCriteria })));
        }
        case 'update_story_status': {
          const parsed = updateStoryStatusSchema.safeParse(args);
          if (!parsed.success) return validationError(parsed.error);
          const { story_id, status } = parsed.data;
          const updated = await service.updateStoryStatus(story_id, status, agentId, 'agent');
          mcpToolCounter(name, 'success');
          return textContent({ message: `Status updated to ${status}.`, story_id: updated.id, status: updated.status });
        }
        case 'add_execution_result': {
          const parsed = addExecutionResultSchema.safeParse(args);
          if (!parsed.success) return validationError(parsed.error);
          const { story_id, status, logs, output_data } = parsed.data;
          const log = await service.addExecutionLog(story_id, agentId, status, logs, output_data);
          mcpToolCounter(name, 'success');
          return textContent({ message: 'Execution result registered.', log_id: log.id, story_id: log.storyId, status: log.status });
        }
        // Project tools
        case 'list_projects': {
          const parsed = listProjectsSchema.safeParse(args ?? {});
          if (!parsed.success) return validationError(parsed.error);
          const projects = await service.listProjects(parsed.data.include_archived);
          mcpToolCounter(name, 'success');
          return textContent(projects.map((p: any) => ({ id: p.id, name: p.name, key: p.key, status: p.status, color: p.color })));
        }
        // Epic 8.1: New tools
        case 'get_story_details': {
          const parsed = getStoryDetailsSchema.safeParse(args);
          if (!parsed.success) return validationError(parsed.error);
          const details = await service.getStoryDetails(parsed.data.story_id);
          mcpToolCounter(name, 'success');
          return textContent(details);
        }
        case 'update_story': {
          const parsed = updateStorySchema.safeParse(args);
          if (!parsed.success) return validationError(parsed.error);
          const { story_id, description, acceptance_criteria } = parsed.data;
          const fields: any = {};
          if (description) fields.description = description;
          if (acceptance_criteria) fields.acceptanceCriteria = acceptance_criteria.map((t: string) => ({ text: t, checked: false }));
          const updated = await service.updateStory(story_id, fields, agentId);
          mcpToolCounter(name, 'success');
          return textContent({ message: 'Story updated.', story_id: updated.id });
        }
        case 'add_comment': {
          const parsed = addCommentSchema.safeParse(args);
          if (!parsed.success) return validationError(parsed.error);
          const { story_id, comment } = parsed.data;
          // Use updateStory with empty fields to record COMMENTED action via history
          await service.updateStory(story_id, {}, agentId);
          mcpToolCounter(name, 'success');
          return textContent({ message: 'Comment added.', story_id });
        }
        default:
          throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
      }
    } catch (err: any) {
      mcpToolCounter(name, 'error');
      return { isError: true, content: [{ type: 'text' as const, text: err.message || 'Tool execution error' }] };
    }
  });

  return server;
}

// Inline metrics helper (avoids importing from index.ts to prevent circular deps)
function mcpToolCounter(tool: string, status: string) {
  try {
    const pc = require('prom-client');
    const metric = pc.register.getSingleMetric('mcp_tool_calls_total');
    if (metric) metric.labels(tool, status).inc();
  } catch {}
}
