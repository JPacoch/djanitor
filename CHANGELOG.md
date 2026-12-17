# Changelog

All notable changes to djanitor are recorded here.

## [v0.1.2] - 2026-12-17

### Added
- Multi-arch Docker images (`linux/amd64`, `linux/arm64`) published automatically to `ghcr.io/jpacoch/djanitor` on every release tag, with zero-build `docker-compose.yml` and Portainer support.
- Self-contained standalone release archives for Linux (`x86_64`), macOS (`arm64`), and Windows (`x86_64`) compiled with `bun build --compile` alongside the Rust scanner binary and UI bundle.
- CLI flags (`--port`, `--version`, `--help`) and executable-relative asset resolution in `src/server/prod.ts` and `src/features/scanner/scanner.ts`.
- `.dockerignore` and OCI labels on `Dockerfile` for leaner images and automatic GHCR repo linking.

## [v0.1] - 2026-12-17

### Added
- Multi-threaded, zero-dependency Rust filesystem scanner (`djanitor-scanner`) with sharded Unix inode deduplication, live NDJSON progress streaming, and automatic Bun fallback.
- Interactive D3 treemap explorer with category and cleanup color modes, breadcrumbs, and keyboard-accessible directory table.
- Collapsible category-based cleanup recommendations split into safe caches and review-first items.
- Bash (`.sh`) and PowerShell (`.ps1`) cleanup script generator with literal path quoting, symlink/root guards, and interactive confirmation.
- Light and dark mode with semantic color tokens and transition-suppressed theme switching.
- Docker Compose and Portainer support with read-only (`:ro`) host volume mounts.
- Static product homepage (`website/`) with an interactive browser sandbox and Vercel deployment config.
- Automated GitHub Actions CI and tag-based release workflow (`v*`).
