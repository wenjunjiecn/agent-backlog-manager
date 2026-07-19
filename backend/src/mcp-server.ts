import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StoryRepository } from './infrastructure/story-repository';
import { StoryService } from './application/story-service';
import { createMcpServer } from './interfaces/mcp/mcp-handler';

async function main() {
  const storyRepo = new StoryRepository();
  const storyService = new StoryService(storyRepo);
  const mcpServer = createMcpServer(storyService);

  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
  console.error('Agent Backlog Manager MCP Server running on Stdio transport');
}

main().catch((error) => {
  console.error('Fatal error in MCP Server:', error);
  process.exit(1);
});
