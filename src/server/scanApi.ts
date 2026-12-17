import {
  cancelActiveScan,
  detectSupportedOS,
  getDefaultHomeDir,
  getLastScanResult,
  getScanProgress,
  runFilesystemScan,
} from '../features/scanner/scanner';

export async function handleScanStart(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => ({}))) as { rootPath?: string };
    const result = await runFilesystemScan(body.rootPath);
    return Response.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Filesystem scan failed';
    if (message === 'SCAN_CANCELLED') {
      return Response.json({ cancelled: true, progress: getScanProgress() }, { status: 200 });
    }
    return Response.json({ error: message }, { status: 500 });
  }
}

export function handleScanStatus(): Response {
  return Response.json({
    progress: getScanProgress(),
    hasResult: Boolean(getLastScanResult()),
  });
}

export function handleScanCancel(): Response {
  return Response.json({ cancelled: true, progress: cancelActiveScan() });
}

export function handleScanResult(): Response {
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
