import * as path from 'node:path';
import { handleApiRequest } from './app';

const port = Number(process.env.PORT || 3000);
const distDir = path.resolve(process.cwd(), 'dist');

const server = Bun.serve({
  port,
  idleTimeout: 120,
  async fetch(req) {
    const apiRes = await handleApiRequest(req);
    if (apiRes) return apiRes;

    const url = new URL(req.url);
    let filePath = path.join(distDir, url.pathname === '/' ? 'index.html' : url.pathname);
    const file = Bun.file(filePath);
    if (await file.exists()) {
      return new Response(file);
    }

    const indexFile = Bun.file(path.join(distDir, 'index.html'));
    if (await indexFile.exists()) {
      return new Response(indexFile);
    }

    return new Response('Build not found. Run `bun run build` first or `bun dev` for development.', {
      status: 404,
    });
  },
});

console.log(`Production server listening on http://localhost:${server.port}`);
