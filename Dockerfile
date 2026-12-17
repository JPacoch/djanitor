FROM rust:1-alpine AS rust-builder

RUN apk add --no-cache musl-dev
WORKDIR /build
COPY rust-scanner ./rust-scanner
RUN cargo build --release --manifest-path rust-scanner/Cargo.toml

FROM oven/bun:1-alpine AS builder

WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install

COPY tsconfig.json vite.config.ts index.html index.ts ./
COPY public ./public
COPY src ./src

RUN bun run build

FROM oven/bun:1-alpine AS runner

LABEL org.opencontainers.image.source="https://github.com/JPacoch/djanitor"
LABEL org.opencontainers.image.description="Local disk space analyser with a parallel Rust scanner, interactive treemap, and reviewable cleanup scripts."
LABEL org.opencontainers.image.licenses="MIT"

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DJANITOR_SCANNER_BIN=/app/bin/djanitor-scanner

COPY --from=rust-builder /build/rust-scanner/target/release/djanitor-scanner ./bin/djanitor-scanner
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/filesystem/info > /dev/null || exit 1

CMD ["bun", "run", "src/server/prod.ts"]
