# Contributing to djanitor

Thanks for helping improve djanitor. Keep pull requests focused, small, and easy to verify.

## Project layout

- `src/`: local disk analyser web application (React + Bun API)
- `rust-scanner/`: zero-dependency multi-threaded Rust scanner binary
- `website/`: static product homepage and interactive sandbox (deployed to Vercel)

## Prerequisites

- [Bun](https://bun.sh) 1.3+
- [Rust](https://rustup.rs) (optional, needed to edit or test `rust-scanner/`)

## Local development

Install dependencies once from the repository root:

```bash
bun install
```

### Run the local webapp

```bash
bun run build:scanner   # optional, compiles the Rust scanner
bun dev                 # webapp on http://localhost:5173 (API on :3001)
```

### Run the marketing website

```bash
bun run dev:site        # website on http://localhost:4321
```

## Checks before opening a pull request

Run all verification commands from the root directory:

```bash
bun run test:scanner
bun run typecheck
bun run build
bun run build:site
```

## Guidelines

- **Read-only guarantee**: the web UI and HTTP API must never delete, move, or modify files on the user's disk. Cleanup happens only through scripts the user inspects and executes manually.
- **Rules parity**: if you add or update a cleanup recommendation rule, update both `rust-scanner/src/rules.rs` and `src/features/recommendations/rules.ts` so the Rust core and Bun fallback stay aligned.
- **Keep dependencies minimal**: `rust-scanner/` uses `std` only so it builds offline in seconds. Avoid adding heavy npm or Cargo dependencies without a clear reason.
