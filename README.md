<p align="center">
  <img src="./public/djanitor-header.svg" alt="djanitor — Local Disk Space Analyser & Safe Cleanup Assistant" width="100%" />
</p>

**djanitor** is a fast, desktop-oriented disk space analyser, interactive D3 treemap explorer, and safe cleanup script generator. It runs natively on **Linux**, **macOS**, **Windows**, and **WSL**, or inside a container via **Docker Compose** / **Portainer**.

---

## Option 1: Run with Bun (Linux, macOS, WSL & Windows)

### 1. Install Bun

- **Linux / macOS / WSL:**
  ```bash
  curl -fsSL https://bun.sh/install | bash
  ```
- **Windows (PowerShell):**
  ```powershell
  powershell -c "irm bun.sh/install.ps1 | iex"
  ```

### 2. Install & Start `djanitor`

```bash
git clone https://github.com/JPacoch/djanitor.git
cd djanitor
bun install
bun dev
```

Open **http://localhost:5173** in your browser.

---

## Option 2: Run with Docker Compose (Linux, macOS, WSL & Windows)

Mount the host directory you want to analyse in **read-only (`:ro`)** mode so the container can inspect disk usage safely while generating cleanup scripts tailored to your host paths.

### Linux / macOS / WSL

```bash
# Scan your home directory (default port 3000)
SCAN_HOST_PATH=$HOME docker compose up -d --build
```

### Windows (PowerShell with Docker Desktop)

```powershell
$env:SCAN_HOST_PATH="C:\Users\$env:USERNAME"; docker compose up -d --build
```

Open **http://localhost:3000** in your browser.

---

## Deploying in Portainer

1. In Portainer, go to **Stacks** -> **Add stack**.
2. Select **Repository** (or **Web editor**) and use [`docker-compose.yml`](./docker-compose.yml).
3. Set environment variables:
   - `SCAN_HOST_PATH`: Host path to inspect (e.g. `/home/youruser` or `/`)
   - `DJANITOR_PORT`: Web UI port (default `3000`)
4. Click **Deploy the stack**.
