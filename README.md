# Agent Backlog Manager (ABM)

**Agent Backlog Manager (ABM)** is an AI-first backlog governance platform designed for Human-in-the-loop (HITL) demand management and execution safety in the AI-agent software engineering era.

Instead of traditional task management systems meant for humans, ABM provides an interface and protocols (MCP) that allow autonomous developer agents to propose requirements, query approved tasks, and write logs, while ensuring humans retain ultimate approval authority and control the boundary of execution.

---

## 🚀 Quick Start

Zero external dependencies — just Node.js ≥ 18. Uses **SQLite** and an **in-memory cache** fallback (Redis optional).

```bash
npx agent-backlog-manager
```

That's it. On first run it will:
1. Install backend & frontend dependencies
2. Generate the Prisma client & sync the SQLite schema
3. Build the backend (TypeScript) and frontend (Vite)
4. Start a single server that serves **both** the dashboard and the REST/MCP API

| Service        | URL                                              |
|----------------|--------------------------------------------------|
| Dashboard      | [http://localhost:3001](http://localhost:3001)   |
| REST API       | http://localhost:3001/api                        |
| MCP SSE        | http://localhost:3001/api/mcp/sse                |
| Metrics        | http://localhost:3001/metrics                    |

The SQLite database file (`abm.db`) is stored in `~/.agent-backlog-manager/` by default — it persists across restarts and is independent of your current working directory.

### CLI Commands

```bash
npx agent-backlog-manager            # Build (if needed) + start server
npx agent-backlog-manager --dev      # Start backend + frontend dev servers (hot reload)
npx agent-backlog-manager --mcp      # Start stdio MCP server (for Cursor/Claude Desktop)
npx agent-backlog-manager --build    # Build backend + frontend only
npx agent-backlog-manager --help     # Show help
```

### Configuration (Environment Variables)

All variables are **optional** with sensible defaults. Set them explicitly for production.

| Variable           | Default                          | Description                                      |
|--------------------|----------------------------------|--------------------------------------------------|
| `DATABASE_URL`     | `~/.agent-backlog-manager/abm.db` | SQLite database path. Override for custom location. |
| `ABM_DATA_DIR`     | `~/.agent-backlog-manager`        | Data directory (used when DATABASE_URL is unset)   |
| `PORT`             | `3001`                           | Server port                                      |
| `JWT_SECRET`       | auto-generated per session       | JWT signing secret. Set for persistent tokens.   |
| `ABM_AUTH_SECRET`  | `abm-dev-auth-secret`            | Shared secret for token issuance                 |
| `REDIS_URL`        | _(unset → in-memory fallback)_   | Optional Redis for distributed cache             |
| `ALLOWED_ORIGINS`  | localhost variants               | Comma-separated CORS origins                     |
| `ABM_AGENT_ID`     | `coder-agent-1`                  | Default agent identity for MCP tool calls        |

**Examples:**

```bash
# Custom port + persistent secret
PORT=8080 JWT_SECRET=my-secret npx agent-backlog-manager

# Use a specific database location
DATABASE_URL=file:/data/abm.db npx agent-backlog-manager

# Or just change the data directory
ABM_DATA_DIR=~/.abm npx agent-backlog-manager

# Connect to Redis (optional, for multi-instance cache)
REDIS_URL=redis://localhost:6379 npx agent-backlog-manager
```

---

## 🏗️ Architecture (Clean Architecture / DDD)

```
backend/
├── src/
│   ├── domain/               # Core Entity Models, Enums, Repository Interfaces
│   ├── application/          # Use Cases and Service Orchestrators (no DB deps)
│   ├── infrastructure/       # Prisma Client, Redis (with in-memory fallback)
│   ├── interfaces/           # Express Controllers, Middlewares, MCP Handlers
│   ├── index.ts              # Express Server (REST + SSE MCP + static frontend)
│   └── mcp-server.ts         # Stdio MCP Server (for CLI agents)
├── prisma/
│   └── schema.prisma         # SQLite schema (zero external DB required)
├── public/                   # Built frontend (served by Express in production)

frontend/
├── src/                      # React + Vite + Tailwind dashboard
└── vite.config.ts            # Dev proxy + build output → backend/public

bin/
└── abm.js                    # Unified CLI launcher (npx entry point)
```

**Zero-dependency distribution:**
- **SQLite** — no external database
- **In-memory cache fallback** — Redis optional
- **Express serves the SPA** — no reverse proxy needed
- **Single process, single port**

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
  * Allowed: Propose stories, query tasks, transition to `IN_PROGRESS`/`DONE`, register execution logs.
  * Restricted: Cannot `APPROVED`/`REJECTED`, cannot modify core story parameters.
* **Human Role** (`X-Role: human`):
  * Allowed: Absolute write authority — review, modify, prioritize, comment.

---

## 🛠️ MCP Server Integration

ABM exposes a Model Context Protocol (MCP) server so your workspace agents can interact with the backlog.

### Provided Tools

| Tool Name | Parameters | Returns | Description |
|-----------|------------|---------|-------------|
| `create_story` | `title`, `description`, `type`, `priority`, `acceptance_criteria` | `{id, status, title}` | Creates a Story in `PENDING_REVIEW`. |
| `list_stories` | `status?`, `priority?`, `type?` | `[Story]` | Queries stories matching filters. |
| `get_approved_tasks` | None | `[Story]` | Gets all `APPROVED` stories. |
| `update_story_status`| `story_id`, `status` | `{success}` | Updates status during execution. |
| `add_execution_result`| `story_id`, `status`, `logs`, `output_data` | `{success}` | Registers execution result. |

### Two MCP transport modes

**1. Stdio mode** (for Cursor / Claude Desktop — recommended):

First build the project, then point your agent client at the compiled launcher:

```bash
npx agent-backlog-manager --build
```

```json
{
  "mcpServers": {
    "agent-backlog-manager": {
      "command": "npx",
      "args": ["agent-backlog-manager", "--mcp"],
      "env": {
        "DATABASE_URL": "file:/absolute/path/to/abm.db"
      }
    }
  }
}
```

Or point directly at the compiled file:

```json
{
  "mcpServers": {
    "agent-backlog-manager": {
      "command": "node",
      "args": ["/path/to/noble-mendel/backend/dist/mcp-server.js"],
      "env": {
        "DATABASE_URL": "file:/path/to/abm.db"
      }
    }
  }
}
```

**2. SSE mode** (for remote / web agents):

Start the server, then connect to the SSE endpoint:

```
http://localhost:3001/api/mcp/sse
```

---

## 🧑‍💻 Local Development

Hot-reload development with separate backend/frontend servers:

```bash
npx agent-backlog-manager --dev
```

- Backend:  http://localhost:3001
- Frontend: http://localhost:3000 (proxies `/api` → 3001)

Use the header emulator banner to switch viewpoints between the **Human Developer** and the **AI Coder Agent**.

---

## 📦 Publishing (for maintainers)

To publish a new version to npm so users can `npx agent-backlog-manager`:

```bash
npm version patch      # or minor / major
npm publish
```

The `files` field in `package.json` ensures only the necessary source is published. The CLI builds on first run, so end users always get a working setup without pre-built binaries.

---

## 📋 Project Documentation

For contributors and maintainers, the following planning documents are available in the repository root:

| Document | Purpose |
|----------|---------|
| [`FULL_IMPLEMENTATION_PLAN.md`](./FULL_IMPLEMENTATION_PLAN.md) | **Top-level integrated plan** — 14 Epics, 63 User Stories, 210 SP, unified roadmap & milestones |
| [`USER_STORIES.md`](./USER_STORIES.md) | Epic 1–9 user stories (39 stories) — security, data model, workflow, realtime, kanban, detail page, A11y, MCP, observability |
| [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) | Epic 1–9 engineering plan (94.5 SP) — WBS, tech approach, risks, acceptance criteria |
| [`SIDEBAR_USER_STORIES.md`](./SIDEBAR_USER_STORIES.md) | Sidebar Epic S1–S5 user stories (24 stories) — approvals, execution logs, reports, integrations, settings |
| [`SIDEBAR_IMPLEMENTATION_PLAN.md`](./SIDEBAR_IMPLEMENTATION_PLAN.md) | Sidebar Epic S1–S5 engineering plan (115.5 SP) — WBS, tech approach, risks, acceptance criteria |

Start with `FULL_IMPLEMENTATION_PLAN.md` for the complete roadmap, then drill into the specific Epic documents for implementation details.
