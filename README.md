# Agent Backlog Manager (ABM)

**Agent Backlog Manager (ABM)** is an AI-first backlog governance platform designed for Human-in-the-loop (HITL) demand management and execution safety in the AI-agent software engineering era. 

Instead of traditional task management systems meant for humans, ABM provides an interface and protocols (MCP) that allow autonomous developer agents to propose requirements, query approved tasks, and write logs, while ensuring humans retain ultimate approval authority and control the boundary of execution.

---

## 🏗️ Architecture Design (Clean Architecture / DDD)

The project structure enforces clean boundaries between core business logic and external web/database frameworks. Both frontend and backend are built using **TypeScript**.

```
backend/
├── src/
│   ├── domain/               # Core Entity Models, Enums, and Repository Interfaces
│   ├── application/          # Use Cases and Service Orchestrators (no database dependencies)
│   ├── infrastructure/       # Prisma Client context, Redis connection and cache management
│   ├── interfaces/           # Express Web Routing Controllers, Middlewares, and MCP Server Tool Handlers
│   ├── index.ts              # Express Server Startup (REST APIs + SSE MCP Server)
│   └── mcp-server.ts         # Stdio-based standalone MCP Server (for CLI agents)
├── prisma/
│   └── schema.prisma         # Database Models for PostgreSQL schema
```

---

## 🚦 Human-In-The-Loop Workflow

```
            [ Agent Proposes Requirement ]
                         │
                         ▼
                  PENDING_REVIEW
                         │
        ┌────────────────┴────────────────┐
        ▼ (Approve)                       ▼ (Reject)
     APPROVED                          REJECTED
        │
        ▼ (Agent pulls task)
   IN_PROGRESS
        │
        ▼ (Agent submits logs)
      DONE
```

### Role-Based Access Boundaries
* **Agent Role** (`X-Role: agent`):
  * Allowed: Propose stories (`create_story`), query tasks (`list_stories`), transition status to `IN_PROGRESS` or `DONE`, and register runtime execution logs.
  * Restricted: Cannot transition status to `APPROVED` or `REJECTED`, and cannot modify core story parameters.
* **Human Role** (`X-Role: human`):
  * Allowed: Absolute write authority. Review stories (Approve/Reject), modify story parameters, adjust priorities, and write review comments.

---

## 🛠️ MCP Server Integration

The platform provides a Model Context Protocol (MCP) server that exposes tools to your workspace agents so they can interact with the backlog.

### Provided Tools

| Tool Name | Parameters | Returns | Description |
|-----------|------------|---------|-------------|
| `create_story` | `title`, `description`, `type`, `priority`, `acceptance_criteria` | `{id, status, title}` | Creates a new Story in `PENDING_REVIEW` state. |
| `list_stories` | `status` (optional), `priority` (optional), `type` (optional) | `[Story]` | Queries all stories matching filters. |
| `get_approved_tasks` | None | `[Story]` | Gets all stories with `APPROVED` status that are ready for implementation. |
| `update_story_status`| `story_id`, `status` (`IN_PROGRESS`, `DONE`) | `{success: true}` | Updates the status of an approved story during execution. |
| `add_execution_result`| `story_id`, `status` (`SUCCESS`, `FAILED`), `logs`, `output_data` | `{success: true}` | Registers the result of the Agent's implementation effort. |

### How to configure in Cursor or Claude Desktop (Stdio mode)
Point your agent client to the compiled stdio launcher.

**Example Cursor Configuration (`.cursorrules` or IDE settings)**:
```json
{
  "mcpServers": {
    "agent-backlog-manager": {
      "command": "node",
      "args": ["/absolute/path/to/noble-mendel/backend/dist/mcp-server.js"],
      "env": {
        "DATABASE_URL": "postgresql://postgres:postgrespassword@localhost:5432/abm?schema=public"
      }
    }
  }
}
```

---

## 🚀 Quick Start (Docker Compose)

The easiest way to spin up Postgres, Redis, the REST/MCP backend, and the React frontend:

### 1. Build and Run Container Suite
```bash
docker-compose up --build
```

On startup, the backend automatically runs `npx prisma db push` to synchronize the tables on PostgreSQL.

* **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
* **REST Backend**: [http://localhost:3001](http://localhost:3001)
* **MCP SSE Endpoint**: [http://localhost:3001/api/mcp/sse](http://localhost:3001/api/mcp/sse)

---

## 🧑‍💻 Manual Development Execution

If you prefer to run services manually on your local host:

### Prerequisites
* PostgreSQL running locally on port `5432` with database `abm` (user `postgres`, password `postgrespassword`)
* Redis running locally on port `6379`

### 1. Start Backend
```bash
cd backend
npm install
npx prisma db push
npm run dev
```

### 2. Start Frontend
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. Use the header emulator banner to switch viewpoints between the **Human Developer** and the **AI Coder Agent** to test workflows.
