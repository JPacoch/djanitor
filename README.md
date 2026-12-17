<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/djanitor-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/djanitor-logo.svg" />
    <img src="./public/djanitor-logo.svg" alt="djanitor" height="36" />
  </picture>
</p>

**djanitor** is a local disk space analyser with an interactive treemap and cleanup script generator. It inspects directories in parallel with a Rust scanner core, highlights caches and build outputs you can reclaim, and generates Bash or PowerShell scripts you review before running. Nothing is deleted from the browser.

It runs locally on Linux, macOS, Windows, and WSL, or in a container with Docker Compose or Portainer.

## Run locally with Bun

Install [Bun](https://bun.sh):

```bash
# Linux, macOS, or WSL
curl -fsSL https://bun.sh/install | bash
```

```powershell
# Windows (PowerShell)
powershell -c "irm bun.sh/install.ps1 | iex"
```

Clone the repo, build the Rust scanner (optional, recommended for large folders), and start the local web app:

```bash
git clone https://github.com/JPacoch/djanitor.git
cd djanitor
bun install
bun run build:scanner
bun dev
```

Open http://localhost:5173.

If Rust (`cargo`) is not installed, djanitor automatically falls back to its built-in Bun filesystem scanner. Building the Rust scanner compiles a small native binary under `rust-scanner/target/release/djanitor-scanner` with no external crates.

## Testing the webapp and website separately

This repository contains both the local disk analyser (`src/`) and the static product website with an interactive demo (`website/`). Both run on Bun:

```bash
# Local disk analyser webapp (dev on :5173, API on :3001)
bun dev

# Production webapp build + server (on :3000)
bun run build
bun run start

# Product website (dev on :4321)
bun run dev:site

# Production website build + preview (on :4321)
bun run build:site
bun run preview:site
```

## Hosting the website on Vercel

Root [`vercel.json`](./vercel.json) is preconfigured so Vercel builds and serves only the static website (`dist-website/`), never the local filesystem server:

- **Install command:** `bun install`
- **Build command:** `bun run build:site`
- **Output directory:** `dist-website`

Import the GitHub repository in Vercel and deploy with default settings; Vercel picks up `vercel.json` automatically and injects the live Git commit SHA into the footer.

## Run with Docker Compose

The container mounts your target directory as read-only (`:ro`) so it can measure usage while writing cleanup scripts with your host paths. The Docker build compiles the Rust scanner automatically.

```bash
# Linux, macOS, or WSL (default port 3000)
SCAN_HOST_PATH=$HOME docker compose up -d --build
```

```powershell
# Windows (PowerShell with Docker Desktop)
$env:SCAN_HOST_PATH="C:\Users\$env:USERNAME"; docker compose up -d --build
```

Open http://localhost:3000.

## Deploy in Portainer

1. Open **Stacks** and click **Add stack**.
2. Point to this repository (or paste [`docker-compose.yml`](./docker-compose.yml)).
3. Set the stack environment variables:
   - `SCAN_HOST_PATH`: host folder to inspect (for example `/home/youruser` or `/`)
   - `DJANITOR_PORT`: port for the web UI (defaults to `3000`)
4. Deploy the stack.

## License

[MIT](./LICENSE) © [Jakub Pacocha](https://jakubpacocha.com)
