import { handleGenerateCleanupScript } from './cleanupScriptApi';
import { handleFilesystemInfo, handleVerifyPaths } from './filesystemApi';
import { handleGetRecommendations } from './recommendationApi';
import {
  handleScanCancel,
  handleScanResult,
  handleScanStart,
  handleScanStatus,
} from './scanApi';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function handleApiRequest(req: Request): Promise<Response | null> {
  const { pathname } = new URL(req.url);
  if (!pathname.startsWith('/api/')) {
    return null;
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  let response: Response;

  if (pathname === '/api/filesystem/info' && req.method === 'GET') {
    response = await handleFilesystemInfo();
  } else if (pathname === '/api/filesystem/verify' && req.method === 'POST') {
    response = await handleVerifyPaths(req);
  } else if (pathname === '/api/scan/start' && req.method === 'POST') {
    response = await handleScanStart(req);
  } else if (pathname === '/api/scan/status' && req.method === 'GET') {
    response = handleScanStatus();
  } else if (pathname === '/api/scan/cancel' && req.method === 'POST') {
    response = handleScanCancel();
  } else if (pathname === '/api/scan/result' && req.method === 'GET') {
    response = handleScanResult();
  } else if (pathname === '/api/recommendations' && req.method === 'GET') {
    response = handleGetRecommendations();
  } else if (pathname === '/api/cleanup/script' && req.method === 'POST') {
    response = await handleGenerateCleanupScript(req);
  } else {
    response = Response.json({ error: `Not found: ${pathname}` }, { status: 404 });
  }

  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function startApiServer(port = 3001) {
  return Bun.serve({
    port,
    idleTimeout: 120,
    async fetch(req) {
      const apiRes = await handleApiRequest(req);
      if (apiRes) return apiRes;
      return new Response('djanitor API server running', { status: 200 });
    },
  });
}
