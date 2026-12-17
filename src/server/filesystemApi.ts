import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { detectSupportedOS, getDefaultHomeDir } from '../features/scanner/scanner';

export async function handleFilesystemInfo(): Promise<Response> {
  const homeDir = getDefaultHomeDir();
  const osType = detectSupportedOS();
  const cwd = process.cwd();

  const presets: { label: string; path: string }[] = [
    {
      label: process.env.SCAN_ROOT ? `Mounted folder (${homeDir})` : 'Home',
      path: homeDir,
    },
  ];

  const actualOsHome = os.homedir();
  if (actualOsHome && actualOsHome !== homeDir) {
    presets.push({ label: 'Container home', path: actualOsHome });
  }

  if (cwd !== homeDir) {
    presets.push({ label: 'Workspace', path: cwd });
  }

  return Response.json({ os: osType, homeDir, cwd, presets });
}

export async function handleVerifyPaths(req: Request): Promise<Response> {
  try {
    const body = (await req.json()) as { paths?: string[] };
    const paths = Array.isArray(body.paths) ? body.paths : [];

    const results = await Promise.all(
      paths.map(async (targetPath) => {
        try {
          const st = await fs.lstat(path.resolve(targetPath));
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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to verify paths';
    return Response.json({ error: message }, { status: 400 });
  }
}
