# Local Disk Space Analyser & Cleanup Assistant

A desktop-oriented local disk space analyser, interactive D3 squarified treemap explorer, rule-based cache detector, and safe cleanup script generator built with **Bun**, **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Lucide React**, and **D3 Hierarchy**.

## Quick Start

Install dependencies:

```bash
bun install
```

Start the unified development server (starts both the Bun filesystem/scan backend and the Vite React frontend in a single command):

```bash
bun dev
```

Open **http://localhost:5173** in your browser.

## Scripts

- `bun dev` — Starts the backend API (`http://localhost:3001`) and Vite frontend (`http://localhost:5173`) with `/api` proxy in a single process.
- `bun run build` — Builds the production frontend bundle into `dist/`.
- `bun start` — Runs the production Bun server serving both `dist/` and `/api/*`.
- `bun run typecheck` — Runs `tsc --noEmit` to verify TypeScript types across frontend and backend.

## Architecture

- `src/components/` — `Dashboard`, `StorageSummary`, `FileExplorer`, `StorageTreemap`, `RecommendationPanel`, `RecommendationItem`, `CleanupScriptModal`
- `src/features/scanner/` — Streaming asynchronous filesystem scanner (`scanner.ts`) with symlink protection, hard-link inode deduplication, permission-error resilience, and live cancellation + optional workstation preset (`demoData.ts`)
- `src/features/recommendations/` — Rule-based recommendation engine (`rules.ts`, `engine.ts`) classifying items into `Safe to remove` and `Review first`
- `src/features/cleanup/` — OS-aware Bash (`.sh`) and PowerShell (`.ps1`) cleanup script generator (`scriptGenerator.ts`) with literal path quoting, symlink/root guards, dry-run mode, and interactive confirmation
- `src/server/` — Bun HTTP API endpoints (`scanApi.ts`, `filesystemApi.ts`, `recommendationApi.ts`, `cleanupScriptApi.ts`, `app.ts`, `dev.ts`, `prod.ts`)
