import { buildDemoScanResult } from '../features/scanner/demoData';
import {
  cancelActiveScan,
  detectSupportedOS,
  getDefaultHomeDir,
  getLastScanResult,
  getScanProgress,
  runFilesystemScan,
} from '../features/scanner/scanner';

let activeScanPromise: Promise<any> | null = null;

export async function handleScanStart(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      rootPath?: string;
      mode?: 'real' | 'demo';
    };

    if (body.mode === 'demo') {
      const demoResult = buildDemoScanResult();
      return Response.json(demoResult);
    }

    // Launch real filesystem scan asynchronously so polling /api/scan/status works smoothly,
    // or await if quick
    activeScanPromise = runFilesystemScan(body.rootPath);
    const result = await activeScanPromise;
    return Response.json(result);
  } catch (err: any) {
    if (err?.message === 'SCAN_CANCELLED') {
      return Response.json(
        { cancelled: true, progress: getScanProgress() },
        { status: 200 }
      );
    }
    return Response.json(
      { error: err?.message || 'Failed to complete filesystem scan' },
      { status: 500 }
    );
  } finally {
    activeScanPromise = null;
  }
}

export function handleScanStatus(): Response {
  return Response.json({
    progress: getScanProgress(),
    hasResult: Boolean(getLastScanResult()),
  });
}

export function handleScanCancel(): Response {
  const progress = cancelActiveScan();
  return Response.json({ cancelled: true, progress });
}

export function handleScanResult(url: URL): Response {
  const mode = url.searchParams.get('mode');
  if (mode === 'demo') {
    return Response.json(buildDemoScanResult());
  }
  const last = getLastScanResult();
  if (!last) {
    return Response.json(
      {
        error: 'No scan completed yet',
        defaultHomeDir: getDefaultHomeDir(),
        os: detectSupportedOS(),
      },
      { status: 404 }
    );
  }
  return Response.json(last);
}
