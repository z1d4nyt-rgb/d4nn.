# syntax=docker/dockerfile:1.7
# ---------------------------------------------------------------------------
# D4NN® Portfolio — production image
# Multi-stage build: compile frontend, prune dev dependencies, run as non-root.
# ---------------------------------------------------------------------------

FROM node:22-bookworm-slim AS build

WORKDIR /app

# Install dependencies first for better layer caching.
COPY package.json package-lock.json ./
RUN npm ci

# Copy only what the build needs.
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY shared ./shared
COPY server ./server

RUN npm run build && npm prune --omit=dev

# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=8787 \
    DB_PATH=/app/server/data/portfolio.db \
    BACKUP_DIR=/app/server/data/backups \
    BACKUP_KEEP=14

WORKDIR /app

COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/shared ./shared

# SQLite data directory (mount a volume here in production).
RUN mkdir -p /app/server/data/backups && chown -R node:node /app/server/data

USER node

EXPOSE 8787
VOLUME ["/app/server/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/api/health').then((res) => { if (!res.ok) process.exit(1); }).catch(() => process.exit(1));"

CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
