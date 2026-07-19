import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { StoryService } from '../../application/story-service';
import { StoryType, StoryPriority, StoryStatus, ExecutionStatus } from '../../domain/story';

export function createMcpServer(service: StoryService): Server {
  const server = new Server(
    {
      name: 'agent-backlog-manager',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Register tools list
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'create_story',
          description: 'Create a new User Story in the backlog. It will default to PENDING_REVIEW state.',
          inputSchema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'The title of the story' },
              description: { type: 'string', description: 'Detailed description of the issue or feature' },
              type: {
                type: 'string',
                enum: ['feature', 'bug', 'optimization', 'refactor', 'security'],
                description: 'The type of the story',
              },
              priority: {
                type: 'string',
                enum: ['P0', 'P1', 'P2', 'P3'],
                description: 'Priority of the story',
              },
              acceptance_criteria: {
                type: 'array',
                items: { type: 'string' },
                description: 'List of acceptance criteria that must be satisfied',
              },
            },
            required: ['title', 'description', 'type', 'priority'],
          },
        },
        {
          name: 'list_stories',
          description: 'List and query stories from the backlog.',
          inputSchema: {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                enum: ['CREATED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'DONE'],
                description: 'Filter stories by status',
              },
              priority: {
                type: 'string',
                enum: ['P0', 'P1', 'P2', 'P3'],
                description: 'Filter stories by priority',
              },
              type: {
                type: 'string',
                enum: ['feature', 'bug', 'optimization', 'refactor', 'security'],
                description: 'Filter stories by type',
              },
            },
          },
        },
        {
          name: 'get_approved_tasks',
          description: 'Get all stories that have been APPROVED by human reviewers and are ready for implementation.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'update_story_status',
          description: 'Update the execution status of an APPROVED story. Agents can transition status to IN_PROGRESS or DONE.',
          inputSchema: {
            type: 'object',
            properties: {
              story_id: { type: 'number', description: 'The ID of the story to update' },
              status: {
                type: 'string',
                enum: ['IN_PROGRESS', 'DONE'],
                description: 'The new execution status',
              },
            },
            required: ['story_id', 'status'],
          },
        },
        {
          name: 'add_execution_result',
          description: 'Record the results of the Agent executing a story, including logs and output data.',
          inputSchema: {
            type: 'object',
            properties: {
              story_id: { type: 'number', description: 'The ID of the story executed' },
              status: {
                type: 'string',
                enum: ['SUCCESS', 'FAILED'],
                description: 'The outcome of the execution',
              },
              logs: { type: 'string', description: 'Logs generated during the execution run' },
              output_data: { type: 'object', description: 'Optional JSON structured output or artifacts metadata' },
            },
            required: ['story_id', 'status', 'logs'],
          },
        },
      ],
    };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case 'create_story': {
          const { title, description, type, priority, acceptance_criteria } = args as any;
          const story = await service.createStory(
            title,
            description,
            type as StoryType,
            priority as StoryPriority,
            acceptance_criteria || [],
            'mcp-agent',
            'agent'
          );
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  message: 'Story created successfully and is now PENDING_REVIEW.',
                  story: {
                    id: story.id,
                    title: story.title,
                    status: story.status,
                    priority: story.priority,
                  },
                }, null, 2),
              },
            ],
          };
        }

        case 'list_stories': {
          const { status, priority, type } = (args || {}) as any;
          const stories = await service.listStories({
            status: status as StoryStatus,
            priority: priority as StoryPriority,
            type: type as StoryType,
          });
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(stories, null, 2),
              },
            ],
          };
        }

        case 'get_approved_tasks': {
          const stories = await service.listStories({ status: 'APPROVED' });
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  stories.map((s) => ({
                    id: s.id,
                    title: s.title,
                    priority: s.priority,
                    type: s.type,
                    description: s.description,
                    acceptanceCriteria: s.acceptanceCriteria,
                  })),
                  null,
                  2
                ),
              },
            ],
          };
        }

        case 'update_story_status': {
          const { story_id, status } = args as any;
          const updated = await service.updateStoryStatus(
            story_id,
            status as StoryStatus,
            'mcp-agent',
            'agent'
          );
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  message: `Story status updated to ${status} successfully.`,
                  story_id: updated.id,
                  status: updated.status,
                }, null, 2),
              },
            ],
          };
        }

        case 'add_execution_result': {
          const { story_id, status, logs, output_data } = args as any;
          const log = await service.addExecutionLog(
            story_id,
            'mcp-agent',
            status as ExecutionStatus,
            logs,
            output_data
          );
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  message: 'Execution result registered successfully.',
                  log_id: log.id,
                  story_id: log.storyId,
                  status: log.status,
                }, null, 2),
              },
            ],
          };
        }

        default:
          throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
      }
    } catch (err: any) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: err.message || 'An error occurred during tool execution',
          },
        ],
      };
    }
  });

  return server;
}
