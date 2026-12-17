import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { handleApiRequest } from './app';
import pkg from '../../package.json';

function parseArgs(argv: string[]) {
  let port = Number(process.env.PORT || 3000);
  let showHelp = false;
  let showVersion = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      showHelp = true;
    } else if (arg === '-v' || arg === '--version') {
      showVersion = true;
    } else if ((arg === '-p' || arg === '--port') && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
    }
  }

  return { port, showHelp, showVersion };
}

function resolveDistDir(): string {
  const execDir = path.dirname(process.execPath);
  const candidates = [
    process.env.DJANITOR_DIST_DIR,
    path.resolve(execDir, 'dist'),
    path.resolve(process.cwd(), 'dist'),
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), 'dist');
}

const { port, showHelp, showVersion } = parseArgs(process.argv.slice(2));

if (showVersion) {
  console.log(`djanitor v${pkg.version}`);
  process.exit(0);
}

if (showHelp) {
  console.log(`djanitor v${pkg.version} - local disk space analyser

Usage:
  djanitor [--port <number>]

Options:
  -p, --port <number>  Port to listen on (default: 3000 or $PORT)
  -v, --version        Show version
  -h, --help           Show this help

Environment variables:
  PORT                 Server port (default: 3000)
  SCAN_ROOT            Default directory to scan (default: user home)
  HOST_PATH_PREFIX     Host path prefix mapped into generated cleanup scripts`);
  process.exit(0);
}

const distDir = resolveDistDir();
const distPrefix = distDir.endsWith(path.sep) ? distDir : distDir + path.sep;

const server = Bun.serve({
  port,
  idleTimeout: 120,
  async fetch(req) {
    const apiRes = await handleApiRequest(req);
    if (apiRes) return apiRes;

    const url = new URL(req.url);
    const relPath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const candidate = path.resolve(distDir, relPath);

    if (candidate.startsWith(distPrefix)) {
      const file = Bun.file(candidate);
      if (await file.exists()) {
        return new Response(file);
      }
    }

    const indexFile = Bun.file(path.join(distDir, 'index.html'));
    if (await indexFile.exists()) {
      return new Response(indexFile);
    }

    return new Response('UI bundle (dist/) not found next to executable.', { status: 404 });
  },
});

console.log(`djanitor v${pkg.version} listening on http://localhost:${server.port}`);
