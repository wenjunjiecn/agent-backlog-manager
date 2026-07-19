# ---- Builder stage: install all deps & compile TypeScript ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- Runtime stage: lean production image ----
FROM node:20-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production

# Install only production dependencies (includes prisma CLI + @prisma/client)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Regenerate Prisma client in the production node_modules
COPY prisma ./prisma
RUN npx prisma generate

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

EXPOSE 3001

# Healthcheck hits the /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:3001/health || exit 1

# Sync DB schema then start the compiled server.
# NOTE: `db push` is used for dev convenience; for real production switch to
# `npx prisma migrate deploy` once migrations are checked in.
CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/index.js"]
