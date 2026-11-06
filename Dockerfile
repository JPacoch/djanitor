# ==============================================================================
# djanitor — Multi-stage Bun Production Dockerfile
# ==============================================================================
FROM oven/bun:1-alpine AS builder

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install

COPY tsconfig.json vite.config.ts index.html index.ts ./
COPY src ./src

RUN bun run build

# ==============================================================================
# Runtime Stage
# ==============================================================================
FROM oven/bun:1-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/filesystem/info > /dev/null || exit 1

CMD ["bun", "run", "src/server/prod.ts"]
