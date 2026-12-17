<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/djanitor-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/djanitor-logo.svg" />
    <img src="./public/djanitor-logo.svg" alt="djanitor" height="36" />
  </picture>
</p>

**djanitor** is a local disk space analyser with an interactive treemap and cleanup script generator. It inspects directories in parallel with a Rust scanner core, highlights caches and build outputs you can reclaim, and generates Bash or PowerShell scripts you review before running. Nothing is deleted from the browser.

Runs on Linux, macOS, Windows, and WSL as a standalone bundle or a read-only Docker container.

## Option 1: Docker / Portainer (no clone or build)

Prebuilt multi-arch images (`linux/amd64` and `linux/arm64`) are published to GitHub Container Registry on every release:

```bash
docker run --rm -p 3000:3000 \
  -v "$HOME:/scan:ro" \
  -e SCAN_ROOT=/scan \
  -e HOST_PATH_PREFIX="$HOME" \
  ghcr.io/jpacoch/djanitor:latest
```

Or with Docker Compose (using [`docker-compose.yml`](./docker-compose.yml)):

```bash
# Linux, macOS, or WSL (default port 3000)
SCAN_HOST_PATH=$HOME docker compose up -d
```

```powershell
# Windows (PowerShell with Docker Desktop)
$env:SCAN_HOST_PATH="C:\Users\$env:USERNAME"; docker compose up -d
```

Open http://localhost:3000.

### Deploying in Portainer

1. Open **Stacks** and click **Add stack**.
2. Paste [`docker-compose.yml`](./docker-compose.yml) (uses `ghcr.io/jpacoch/djanitor:latest` with no build step).
3. Set the stack environment variables:
   - `SCAN_HOST_PATH`: host folder to inspect (for example `/home/youruser` or `/`)
   - `DJANITOR_PORT`: port for the web UI (defaults to `3000`)
4. Deploy the stack.

## Option 2: Standalone download (Linux, macOS, Windows, WSL)

Download the release archive for your platform from [GitHub Releases](https://github.com/JPacoch/djanitor/releases) (no Git, Bun, or Rust required):

- **Linux / WSL (`x86_64`)**: `djanitor-<tag>-linux-x86_64.tar.gz`
- **macOS (`arm64`)**: `djanitor-<tag>-darwin-arm64.tar.gz`
- **Windows (`x86_64`)**: `djanitor-<tag>-windows-x86_64.zip`

Extract the archive and run `./djanitor` (or `djanitor.exe` on Windows). Pass `--port 8080` to use a custom port, then open http://localhost:3000.

## Option 3: Run from source with Bun

```bash
git clone https://github.com/JPacoch/djanitor.git
cd djanitor
bun install
bun run build:scanner   # optional; falls back to Bun scanner if Rust is not installed
bun dev
```

Open http://localhost:5173.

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

Import the GitHub repository in Vercel with Root Directory set to `.` and deploy.

## License

[MIT](./LICENSE) © [Jakub Pacocha](https://jakubpacocha.com)
