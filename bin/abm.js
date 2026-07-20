#!/usr/bin/env node
/**
 * Agent Backlog Manager (ABM) — Unified CLI Launcher
 *
 * Usage:
 *   npx agent-backlog-manager            # Build (if needed) + start server
 *   npx agent-backlog-manager --dev      # Start backend + frontend dev servers
 *   npx agent-backlog-manager --mcp      # Start stdio MCP server (for Cursor/Claude)
 *   npx agent-backlog-manager --build    # Build backend + frontend only
 *   npx agent-backlog-manager --help     # Show help
 *
 * Environment:
 *   DATABASE_URL       SQLite path (default: ~/.agent-backlog-manager/abm.db)
 *   ABM_DATA_DIR       Data directory (default: ~/.agent-backlog-manager)
 *   PORT               Server port (default: 3001)
 *   JWT_SECRET         JWT signing secret (auto-generated if unset)
 *   ABM_AUTH_SECRET    Token issuance shared secret (dev default if unset)
 */

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---------------------------------------------------------------------------
// Paths & cross-platform constants
// ---------------------------------------------------------------------------
const ROOT = path.join(__dirname, '..');
const BACKEND = path.join(ROOT, 'backend');
const FRONTEND = path.join(ROOT, 'frontend');
const BACKEND_DIST = path.join(BACKEND, 'dist', 'index.js');
const BACKEND_PUBLIC = path.join(BACKEND, 'public', 'index.html');
const MCP_ENTRY = path.join(BACKEND, 'dist', 'mcp-server.js');

const IS_WIN = process.platform === 'win32';
const NPM = IS_WIN ? 'npm.cmd' : 'npm';
const NPX = IS_WIN ? 'npx.cmd' : 'npx';
const NODE = IS_WIN ? 'node.exe' : 'node';

// ---------------------------------------------------------------------------
// Minimal ANSI color helpers (no dependencies)
// ---------------------------------------------------------------------------
const c = (() => {
  const t = process.stdout.isTTY;
  const wrap = (n) => (t ? `\x1b[${n}m` : '');
  return {
    reset: wrap(0), bold: wrap(1), dim: wrap(2),
    cyan: wrap(36), green: wrap(32), yellow: wrap(33),
    red: wrap(31), magenta: wrap(35),
  };
})();

const stamp = () => new Date().toISOString().slice(11, 19);
const log = (icon, msg) => console.log(`${c.dim}${stamp()}${c.reset} ${icon} ${msg}`);
const info = (m) => log(`${c.cyan}ℹ${c.reset}`, m);
const ok = (m) => log(`${c.green}✓${c.reset}`, m);
const warn = (m) => log(`${c.yellow}⚠${c.reset}`, m);
const err = (m) => log(`${c.red}✗${c.reset}`, m);
const banner = (m) => console.log(`\n${c.bold}${c.magenta}${m}${c.reset}\n`);

const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } };

// ---------------------------------------------------------------------------
// Spawn helpers
// ---------------------------------------------------------------------------
function runSync(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, {
    stdio: opts.silent ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    cwd: opts.cwd || ROOT,
    env: { ...process.env, ...(opts.env || {}) },
    shell: false,
  });
  if (result.status !== 0 && !opts.allowFail) {
    const stderr = result.stderr ? result.stderr.toString().trim() : '';
    err(`Command failed: ${cmd} ${args.join(' ')}${stderr ? '\n' + stderr : ''}`);
    process.exit(result.status || 1);
  }
  return result;
}

function runAsync(cmd, args, opts = {}) {
  return spawn(cmd, args, {
    stdio: 'inherit',
    cwd: opts.cwd || ROOT,
    env: { ...process.env, ...(opts.env || {}) },
    shell: false,
  });
}

// Attach a child to the parent's lifecycle + forward signals
function attach(child) {
  child.on('exit', (code) => process.exit(code || 0));
  ['SIGINT', 'SIGTERM'].forEach((sig) => process.on(sig, () => child.kill(sig)));
}

// ---------------------------------------------------------------------------
// Default environment
// ---------------------------------------------------------------------------
// Default data dir in the user's home: persists across npx invocations and
// regardless of the current working directory.
const DATA_DIR = process.env.ABM_DATA_DIR
  || path.join(require('os').homedir(), '.agent-backlog-manager');

function ensureEnv() {
  // SQLite: store in the user's home dir so the database persists across npx
  // runs no matter where the user invokes it. Prisma resolves `file:` relative
  // to schema.prisma, so we MUST use an absolute path.
  if (!process.env.DATABASE_URL) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    process.env.DATABASE_URL = `file:${path.join(DATA_DIR, 'abm.db')}`;
  }
  if (!process.env.PORT) process.env.PORT = '3001';
  if (!process.env.NODE_ENV) process.env.NODE_ENV = 'production';
  if (!process.env.ABM_AGENT_ID) process.env.ABM_AGENT_ID = 'coder-agent-1';
  if (!process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS = `http://localhost:${process.env.PORT},http://localhost:3000,http://localhost:5173,http://localhost:5174`;
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    warn('JWT_SECRET not set — generated a random one for this session.');
  }
  if (!process.env.ABM_AUTH_SECRET) {
    process.env.ABM_AUTH_SECRET = 'abm-dev-auth-secret';
    warn('ABM_AUTH_SECRET not set — using dev default.');
  }
  // Allow legacy X-Role/X-User header auth in dev for backward compatibility.
  // In production, set ABM_ALLOW_LEGACY_AUTH=false (or omit) to require JWT.
  if (!process.env.ABM_ALLOW_LEGACY_AUTH) {
    process.env.ABM_ALLOW_LEGACY_AUTH = 'true';
  }
}

// ---------------------------------------------------------------------------
// Setup steps
// ---------------------------------------------------------------------------
function ensureNodeVersion() {
  const version = runSync(NODE, ['--version'], { silent: true }).stdout.toString().trim();
  const major = parseInt(version.slice(1).split('.')[0], 10);
  if (major < 18) {
    err(`Node.js >= 18 required (current: ${version}).`);
    process.exit(1);
  }
  info(`Node.js ${version} detected.`);
}

function ensureDeps(dir, marker) {
  if (exists(path.join(dir, 'node_modules', marker))) return;
  banner(`Installing dependencies (${path.basename(dir)})…`);
  runSync(NPM, ['install', '--prefix', dir]);
  ok('Dependencies installed.');
}

function prismaGenerate() {
  banner('Generating Prisma client…');
  runSync(NPX, ['prisma', 'generate'], { cwd: BACKEND });
  ok('Prisma client generated.');
}

function prismaPush() {
  banner('Syncing database schema (SQLite)…');
  info(`Database: ${process.env.DATABASE_URL}`);
  runSync(NPX, ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss'], {
    cwd: BACKEND,
    env: { DATABASE_URL: process.env.DATABASE_URL },
  });
  ok('Database schema synced.');
}

function buildBackend() {
  if (exists(BACKEND_DIST)) { info('Backend already built, skipping.'); return; }
  banner('Building backend (TypeScript)…');
  runSync(NPM, ['run', 'build', '--prefix', BACKEND]);
  ok('Backend built.');
}

function buildFrontend() {
  if (exists(BACKEND_PUBLIC)) { info('Frontend already built, skipping.'); return; }
  banner('Building frontend (Vite)…');
  runSync(NPM, ['run', 'build', '--prefix', FRONTEND], { env: { VITE_API_URL: '/api' } });
  ok('Frontend built → backend/public.');
}

// Prepare: deps + prisma + (optionally) builds
function prepare({ build = true, frontendDeps = true } = {}) {
  ensureNodeVersion();
  ensureDeps(BACKEND, '@prisma/client');
  if (frontendDeps) ensureDeps(FRONTEND, 'vite');
  prismaGenerate();
  prismaPush();
  if (build) {
    buildBackend();
    if (frontendDeps) buildFrontend();
  }
}

// ---------------------------------------------------------------------------
// Run modes
// ---------------------------------------------------------------------------
function startServer() {
  banner('Starting Agent Backlog Manager…');
  info(`Dashboard:  http://localhost:${process.env.PORT}`);
  info(`REST API:   http://localhost:${process.env.PORT}/api`);
  info(`MCP SSE:    http://localhost:${process.env.PORT}/api/mcp/sse`);
  info(`Metrics:    http://localhost:${process.env.PORT}/metrics`);
  info(`Database:   ${process.env.DATABASE_URL}\n`);
  attach(runAsync(NODE, [BACKEND_DIST], { cwd: BACKEND, env: { DATABASE_URL: process.env.DATABASE_URL } }));
}

function startMcp() {
  banner('Starting ABM MCP Server (stdio)…');
  info('Connect from Cursor / Claude Desktop via stdio transport.');
  info(`Database: ${process.env.DATABASE_URL}\n`);
  if (!exists(MCP_ENTRY)) {
    err('MCP server not built. Run "npx agent-backlog-manager --build" first.');
    process.exit(1);
  }
  attach(runAsync(NODE, [MCP_ENTRY], { cwd: BACKEND, env: { DATABASE_URL: process.env.DATABASE_URL } }));
}

function startDev() {
  banner('Starting ABM in development mode…');
  info('Backend:  http://localhost:3001  (nodemon + ts-node)');
  info('Frontend: http://localhost:3000  (Vite dev, /api proxied)');
  info(`Database: ${process.env.DATABASE_URL}\n`);

  const backend = runAsync(NPM, ['run', 'dev', '--prefix', BACKEND], { cwd: BACKEND });
  const frontend = runAsync(NPM, ['run', 'dev', '--prefix', FRONTEND], { cwd: FRONTEND });

  const killAll = () => {
    try { backend.kill('SIGTERM'); } catch {}
    try { frontend.kill('SIGTERM'); } catch {}
    process.exit(0);
  };
  backend.on('exit', (code) => { if (code) { err(`Backend exited (${code})`); killAll(); } });
  frontend.on('exit', (code) => { if (code) { err(`Frontend exited (${code})`); killAll(); } });
  ['SIGINT', 'SIGTERM'].forEach((sig) => process.on(sig, killAll));
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function printHelp() {
  console.log(`
${c.bold}Agent Backlog Manager (ABM)${c.reset}

${c.bold}Usage:${c.reset}
  npx agent-backlog-manager              Build (if needed) & start the server
  npx agent-backlog-manager --dev        Start backend + frontend dev servers
  npx agent-backlog-manager --mcp        Start stdio MCP server (for agents)
  npx agent-backlog-manager --build      Build backend + frontend only
  npx agent-backlog-manager --help       Show this help

${c.bold}Environment:${c.reset}
  DATABASE_URL       SQLite path (default: ~/.agent-backlog-manager/abm.db)
  ABM_DATA_DIR       Data directory (default: ~/.agent-backlog-manager)
  PORT               Server port (default: 3001)
  JWT_SECRET         JWT signing secret (auto-generated if unset)
  ABM_AUTH_SECRET    Token issuance shared secret (dev default if unset)
  ALLOWED_ORIGINS    Comma-separated CORS origins

${c.bold}Examples:${c.reset}
  npx agent-backlog-manager
  PORT=8080 npx agent-backlog-manager
  DATABASE_URL=file:/data/abm.db npx agent-backlog-manager
  ABM_DATA_DIR=~/.abm npx agent-backlog-manager
`);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) return printHelp();

  ensureEnv();

  const flag = argv.find((a) => a.startsWith('--'));
  switch (flag) {
    case '--build':
      prepare();
      ok('Build complete.');
      break;
    case '--mcp':
      prepare({ build: true, frontendDeps: false });
      startMcp();
      break;
    case '--dev':
      prepare({ build: false });
      startDev();
      break;
    default:
      prepare();
      startServer();
      break;
  }
}

main();
