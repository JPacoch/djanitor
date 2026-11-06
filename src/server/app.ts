import { handleGenerateCleanupScript } from './cleanupScriptApi';
import { handleFilesystemInfo, handleVerifyPaths } from './filesystemApi';
import { handleGetRecommendations } from './recommendationApi';
import {
  handleScanCancel,
  handleScanResult,
  handleScanStart,
  handleScanStatus,
} from './scanApi';

export async function handleApiRequest(req: Request): Promise<Response | null> {
  const url = new URL(req.url);
  const { pathname } = url;

  if (!pathname.startsWith('/api/')) {
    return null;
  }

  // CORS headers for local dev flexibility
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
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
    response = handleScanResult(url);
  } else if (pathname === '/api/recommendations' && req.method === 'GET') {
    response = handleGetRecommendations();
  } else if (pathname === '/api/cleanup/script' && req.method === 'POST') {
    response = await handleGenerateCleanupScript(req);
  } else {
    response = Response.json({ error: `Not found: ${pathname}` }, { status: 404 });
  }

  // Attach CORS headers
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders)) {
    headers.set(k, v);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function startApiServer(port = 3001) {
  const server = Bun.serve({
    port,
    idleTimeout: 120,
    async fetch(req) {
      const apiRes = await handleApiRequest(req);
      if (apiRes) return apiRes;
      return new Response('SysAlert API Server Running', { status: 200 });
    },
  });

  return server;
}
