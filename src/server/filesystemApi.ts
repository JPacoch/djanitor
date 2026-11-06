import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { detectSupportedOS, getDefaultHomeDir } from '../features/scanner/scanner';

export async function handleFilesystemInfo(): Promise<Response> {
  const homeDir = getDefaultHomeDir();
  const os = detectSupportedOS();
  const cwd = process.cwd();

  const presets = [
    { label: 'Home Directory (~)', path: homeDir },
    { label: 'Current Workspace', path: cwd },
  ];

  return Response.json({
    os,
    homeDir,
    cwd,
    presets,
  });
}

export async function handleVerifyPaths(req: Request): Promise<Response> {
  try {
    const body = (await req.json()) as { paths?: string[] };
    const paths = Array.isArray(body.paths) ? body.paths : [];

    const results = await Promise.all(
      paths.map(async (targetPath) => {
        try {
          const resolved = path.resolve(targetPath);
          const st = await fs.lstat(resolved);
          return {
            path: targetPath,
            exists: true,
            isSymbolicLink: st.isSymbolicLink(),
            isDirectory: st.isDirectory(),
            lastModified: st.mtimeMs,
          };
        } catch {
          return {
            path: targetPath,
            exists: false,
            isSymbolicLink: false,
            isDirectory: false,
          };
        }
      })
    );

    return Response.json({ results });
  } catch (err: any) {
    return Response.json(
      { error: err?.message || 'Failed to verify paths' },
      { status: 400 }
    );
  }
}
