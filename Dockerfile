# syntax=docker/dockerfile:1

# ---- Build stage: install all deps and compile TypeScript ----
FROM node:20-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# ---- Production dependencies only (no devDependencies) ----
FROM node:20-alpine AS prod-deps
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile

# ---- Runtime: minimal image with compiled output + prod deps + dataset ----
FROM node:20-alpine AS runtime
WORKDIR /app
# PORT is overridden at runtime by the host (Render injects its own); 3000 is the local default.
# LOG_DIR=/tmp keeps actions_log.jsonl writable on read-only / ephemeral container filesystems.
ENV NODE_ENV=production \
    PORT=3000 \
    LOG_DIR=/tmp
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/data ./data
COPY package.json ./
EXPOSE 3000
CMD ["node", "dist/main.js"]
