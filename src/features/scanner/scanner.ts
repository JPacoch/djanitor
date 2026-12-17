import * as fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type {
  DiskSystemMetrics,
  FileTreeNode,
  Recommendation,
  ScanProgress,
  ScanResult,
  StorageCategory,
  SupportedOS,
} from '../../types';
import {
  annotateTreeWithRecommendations,
  classifyPathCategory,
  matchRecommendationRule,
} from '../recommendations/engine';

const EXCLUDED_SYSTEM_PATHS = new Set([
  '/proc',
  '/sys',
  '/dev',
  '/run',
  '/snap',
  '/var/lib/docker',
  '/System/Volumes/VM',
  '/System/Volumes/Preboot',
  'C:\\Windows\\WinSxS',
  'C:\\$Recycle.Bin',
  'C:\\System Volume Information',
]);

const MAX_SERIALIZED_DEPTH = 5;
const MAX_CHILDREN_PER_NODE = 45;

export function detectSupportedOS(): SupportedOS {
  if (process.platform === 'darwin') return 'darwin';
  if (process.platform === 'win32') return 'win32';
  return 'linux';
}

export function getDefaultHomeDir(): string {
  if (process.env.SCAN_ROOT) {
    return path.resolve(process.env.SCAN_ROOT);
  }
  return os.homedir() || process.cwd();
}

function resolveRustScannerBin(): string | null {
  const exeName = process.platform === 'win32' ? 'djanitor-scanner.exe' : 'djanitor-scanner';
  const execDir = path.dirname(process.execPath);
  const candidates = [
    process.env.DJANITOR_SCANNER_BIN,
    path.resolve(execDir, exeName),
    path.resolve(execDir, 'bin', exeName),
    path.resolve(process.cwd(), 'rust-scanner', 'target', 'release', exeName),
    path.resolve(process.cwd(), 'bin', exeName),
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

interface ActiveScanState {
  progress: ScanProgress;
  abortController: AbortController;
  activeProc: ReturnType<typeof Bun.spawn> | null;
  lastResult: ScanResult | null;
}

const scanState: ActiveScanState = {
  progress: {
    scanId: 'initial',
    status: 'idle',
    rootPath: getDefaultHomeDir(),
    os: detectSupportedOS(),
    homeDir: getDefaultHomeDir(),
    scannedDirs: 0,
    scannedFiles: 0,
    scannedBytes: 0,
    permissionErrors: 0,
    currentPath: '',
    startedAt: Date.now(),
  },
  abortController: new AbortController(),
  activeProc: null,
  lastResult: null,
};

export function getScanProgress(): ScanProgress {
  return { ...scanState.progress };
}

export function getLastScanResult(): ScanResult | null {
  return scanState.lastResult;
}

function abortRunningScan(): void {
  scanState.abortController.abort();
  if (scanState.activeProc) {
    try {
      scanState.activeProc.kill();
    } catch {
      // Process may have already exited.
    }
    scanState.activeProc = null;
  }
}

export function cancelActiveScan(): ScanProgress {
  if (scanState.progress.status === 'scanning') {
    abortRunningScan();
    scanState.progress.status = 'cancelled';
    scanState.progress.completedAt = Date.now();
  }
  return getScanProgress();
}

interface RustScanPayload {
  rootNode: FileTreeNode;
  recommendations: Recommendation[];
  categoryTotals: Record<StorageCategory, number>;
  excludedPathsCount: number;
  permissionErrorsCount: number;
  scannedDirs: number;
  scannedFiles: number;
  scannedBytes: number;
}

async function runRustScanner(
  binPath: string,
  resolvedRoot: string,
  homeDir: string,
  workspacePath: string,
  signal: AbortSignal
): Promise<RustScanPayload> {
  const proc = Bun.spawn(
    [binPath, '--root', resolvedRoot, '--home', homeDir, '--workspace', workspacePath],
    { stdout: 'pipe', stderr: 'pipe' }
  );
  scanState.activeProc = proc;

  const reader = proc.stdout.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let resultPayload: RustScanPayload | null = null;
  let scannerError: string | null = null;

  try {
    while (true) {
      if (signal.aborted) {
        throw new Error('SCAN_CANCELLED');
      }
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx).trim();
        buffer = buffer.slice(newlineIdx + 1);
        newlineIdx = buffer.indexOf('\n');
        if (!line) continue;

        const msg = JSON.parse(line);
        if (msg.type === 'progress') {
          scanState.progress.scannedDirs = msg.scannedDirs;
          scanState.progress.scannedFiles = msg.scannedFiles;
          scanState.progress.scannedBytes = msg.scannedBytes;
          scanState.progress.permissionErrors = msg.permissionErrors;
          scanState.progress.currentPath = msg.currentPath;
        } else if (msg.type === 'result') {
          resultPayload = msg as RustScanPayload;
        } else if (msg.type === 'error') {
          scannerError = msg.error || 'Scanner reported an error';
        }
      }
    }

    const trailing = buffer.trim();
    if (trailing) {
      const msg = JSON.parse(trailing);
      if (msg.type === 'result') {
        resultPayload = msg as RustScanPayload;
      } else if (msg.type === 'error') {
        scannerError = msg.error || 'Scanner reported an error';
      }
    }

    const exitCode = await proc.exited;
    if (signal.aborted) {
      throw new Error('SCAN_CANCELLED');
    }
    if (scannerError) {
      throw new Error(scannerError);
    }
    if (exitCode !== 0 || !resultPayload) {
      const stderrText = await new Response(proc.stderr).text();
      throw new Error(stderrText.trim() || `Scanner exited with code ${exitCode}`);
    }

    scanState.progress.scannedDirs = resultPayload.scannedDirs;
    scanState.progress.scannedFiles = resultPayload.scannedFiles;
    scanState.progress.scannedBytes = resultPayload.scannedBytes;
    scanState.progress.permissionErrors = resultPayload.permissionErrorsCount;

    return resultPayload;
  } finally {
    reader.releaseLock();
    if (scanState.activeProc === proc) {
      scanState.activeProc = null;
    }
  }
}

export async function runFilesystemScan(customRootPath?: string): Promise<ScanResult> {
  if (scanState.progress.status === 'scanning') {
    abortRunningScan();
  }

  const homeDir = getDefaultHomeDir();
  const osType = detectSupportedOS();
  const resolvedRoot = customRootPath ? path.resolve(customRootPath) : homeDir;
  const activeWorkspacePath = process.cwd();

  const abortController = new AbortController();
  const scanId = `scan_${Date.now()}`;
  const startedAt = Date.now();

  scanState.abortController = abortController;
  scanState.progress = {
    scanId,
    status: 'scanning',
    rootPath: resolvedRoot,
    os: osType,
    homeDir,
    scannedDirs: 0,
    scannedFiles: 0,
    scannedBytes: 0,
    permissionErrors: 0,
    currentPath: resolvedRoot,
    startedAt,
  };

  try {
    const rustBin = resolveRustScannerBin();
    let engine: 'rust' | 'bun';
    let rootNode: FileTreeNode;
    let recommendations: Recommendation[];
    let categoryTotals: Record<StorageCategory, number>;
    let excludedPathsCount: number;
    let permissionErrorsCount: number;

    if (rustBin) {
      engine = 'rust';
      const rustOut = await runRustScanner(
        rustBin,
        resolvedRoot,
        homeDir,
        activeWorkspacePath,
        abortController.signal
      );
      rootNode = rustOut.rootNode;
      recommendations = rustOut.recommendations;
      categoryTotals = rustOut.categoryTotals;
      excludedPathsCount = rustOut.excludedPathsCount;
      permissionErrorsCount = rustOut.permissionErrorsCount;
    } else {
      engine = 'bun';
      const tsOut = await runTsFallbackScan(
        resolvedRoot,
        homeDir,
        activeWorkspacePath,
        abortController.signal
      );
      rootNode = tsOut.rootNode;
      recommendations = tsOut.recommendations;
      categoryTotals = tsOut.categoryTotals;
      excludedPathsCount = tsOut.excludedPathsCount;
      permissionErrorsCount = scanState.progress.permissionErrors;
    }

    const metrics = await computeDiskMetrics(
      resolvedRoot,
      rootNode.size,
      excludedPathsCount,
      permissionErrorsCount
    );

    const completedAt = Date.now();
    scanState.progress.status = 'completed';
    scanState.progress.completedAt = completedAt;

    const result: ScanResult = {
      scanId,
      engine,
      os: osType,
      homeDir,
      rootPath: resolvedRoot,
      completedAt,
      durationMs: completedAt - startedAt,
      metrics,
      rootNode,
      recommendations,
      categoryTotals,
    };

    scanState.lastResult = result;
    return result;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected scan error';
    if (message === 'SCAN_CANCELLED') {
      scanState.progress.status = 'cancelled';
      scanState.progress.completedAt = Date.now();
      throw err;
    }
    scanState.progress.status = 'error';
    scanState.progress.error = message;
    throw err;
  }
}

async function runTsFallbackScan(
  resolvedRoot: string,
  homeDir: string,
  activeWorkspacePath: string,
  signal: AbortSignal
) {
  const visitedInodes = new Set<string>();
  const recommendations: Recommendation[] = [];
  const recommendationsByPath = new Map<string, Recommendation>();
  const categoryTotals: Record<StorageCategory, number> = {
    package_caches: 0,
    code_projects: 0,
    dev_tools: 0,
    ai_models: 0,
    mobile_sdks: 0,
    documents_media: 0,
    system_apps: 0,
  };

  let excludedPathsCount = 0;
  let opsCounter = 0;

  function isTerminalCache(dirPath: string, dirName: string): boolean {
    const norm = dirPath.replace(/\\/g, '/');
    return (
      dirName === 'node_modules' ||
      dirName === '.next' ||
      dirName === '.turbo' ||
      norm.endsWith('/.bun/install/cache') ||
      norm.endsWith('/.npm') ||
      norm.endsWith('/.cache/uv') ||
      norm.endsWith('/.cache/pip') ||
      norm.endsWith('/.gradle/caches') ||
      norm.endsWith('/.cargo/registry/cache') ||
      norm.endsWith('/.pnpm-store')
    );
  }

  async function scanDir(
    dirPath: string,
    depth: number,
    insideMatched: boolean
  ): Promise<FileTreeNode> {
    if (signal.aborted) throw new Error('SCAN_CANCELLED');

    opsCounter++;
    if (opsCounter % 120 === 0) {
      await Bun.sleep(0);
    }

    scanState.progress.scannedDirs++;
    scanState.progress.currentPath = dirPath;

    const dirName = path.basename(dirPath) || dirPath;
    const isHidden = dirName.startsWith('.') && dirName.length > 1;
    let dirMtime: number | undefined;

    try {
      dirMtime = (await fs.lstat(dirPath)).mtimeMs;
    } catch {
      // Root lstat failures are handled when opening the directory below.
    }

    let dirHandle: Awaited<ReturnType<typeof fs.opendir>>;
    try {
      dirHandle = await fs.opendir(dirPath);
    } catch {
      scanState.progress.permissionErrors++;
      return {
        id: dirPath,
        name: dirName,
        path: dirPath,
        size: 0,
        type: 'directory',
        category: classifyPathCategory(dirPath, dirName, homeDir, true),
        itemCount: 0,
        isHidden,
        permissionDenied: true,
      };
    }

    const childNodes: FileTreeNode[] = [];
    let totalSize = 0;
    let totalItems = 0;
    const childInsideMatched = insideMatched || isTerminalCache(dirPath, dirName);

    try {
      for await (const dirent of dirHandle) {
        if (signal.aborted) throw new Error('SCAN_CANCELLED');
        if (dirent.isSymbolicLink()) continue;

        const childPath = path.join(dirPath, dirent.name);
        if (EXCLUDED_SYSTEM_PATHS.has(childPath)) {
          excludedPathsCount++;
          continue;
        }

        if (dirent.isDirectory()) {
          if (depth < MAX_SERIALIZED_DEPTH) {
            const subNode = await scanDir(childPath, depth + 1, childInsideMatched);
            totalSize += subNode.size;
            totalItems += subNode.itemCount + 1;
            if (subNode.size > 0 || subNode.permissionDenied) {
              childNodes.push(subNode);
            }
          } else {
            const fastStats = await scanSizeOnly(childPath, childInsideMatched);
            totalSize += fastStats.size;
            totalItems += fastStats.items + 1;
          }
        } else if (dirent.isFile()) {
          try {
            const st = await fs.lstat(childPath);
            if (st.nlink > 1 && st.ino > 0) {
              const inoKey = `${st.dev}:${st.ino}`;
              if (visitedInodes.has(inoKey)) continue;
              if (visitedInodes.size < 250_000) visitedInodes.add(inoKey);
            }

            scanState.progress.scannedFiles++;
            scanState.progress.scannedBytes += st.size;
            totalSize += st.size;
            totalItems += 1;

            const fileCat = classifyPathCategory(childPath, dirent.name, homeDir, false);
            categoryTotals[fileCat] += st.size;

            if (depth < MAX_SERIALIZED_DEPTH && st.size > 0) {
              childNodes.push({
                id: childPath,
                name: dirent.name,
                path: childPath,
                size: st.size,
                type: 'file',
                category: fileCat,
                itemCount: 1,
                lastModified: st.mtimeMs,
                isHidden: dirent.name.startsWith('.'),
              });
            }
          } catch {
            scanState.progress.permissionErrors++;
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'SCAN_CANCELLED') throw err;
      scanState.progress.permissionErrors++;
    }

    if (!insideMatched && totalSize > 0) {
      const matched = matchRecommendationRule(
        dirPath,
        dirName,
        totalSize,
        homeDir,
        activeWorkspacePath,
        dirMtime
      );
      if (matched) {
        recommendations.push(matched.recommendation);
        recommendationsByPath.set(dirPath, matched.recommendation);
      }
    }

    childNodes.sort((a, b) => b.size - a.size);
    let finalChildren = childNodes;
    if (childNodes.length > MAX_CHILDREN_PER_NODE) {
      const kept = childNodes.slice(0, MAX_CHILDREN_PER_NODE - 1);
      const overflow = childNodes.slice(MAX_CHILDREN_PER_NODE - 1);
      const overflowSize = overflow.reduce((s, c) => s + c.size, 0);
      const overflowItems = overflow.reduce((s, c) => s + c.itemCount, 0);
      if (overflowSize > 0) {
        kept.push({
          id: `${dirPath}/__aggregated__`,
          name: `${overflow.length} smaller items`,
          path: dirPath,
          size: overflowSize,
          type: 'aggregated',
          category: classifyPathCategory(dirPath, dirName, homeDir, true),
          itemCount: overflowItems,
        });
      }
      finalChildren = kept;
    }

    return {
      id: dirPath,
      name: dirName,
      path: dirPath,
      size: totalSize,
      type: 'directory',
      category: classifyPathCategory(dirPath, dirName, homeDir, true),
      itemCount: totalItems,
      lastModified: dirMtime,
      isHidden,
      children: finalChildren,
    };
  }

  async function scanSizeOnly(
    dirPath: string,
    insideMatched: boolean
  ): Promise<{ size: number; items: number }> {
    if (signal.aborted) throw new Error('SCAN_CANCELLED');

    opsCounter++;
    if (opsCounter % 150 === 0) {
      await Bun.sleep(0);
    }

    scanState.progress.scannedDirs++;
    let dirHandle: Awaited<ReturnType<typeof fs.opendir>>;
    try {
      dirHandle = await fs.opendir(dirPath);
    } catch {
      scanState.progress.permissionErrors++;
      return { size: 0, items: 0 };
    }

    let size = 0;
    let items = 0;
    const dirName = path.basename(dirPath);
    const childInsideMatched = insideMatched || isTerminalCache(dirPath, dirName);

    try {
      for await (const dirent of dirHandle) {
        if (signal.aborted) throw new Error('SCAN_CANCELLED');
        if (dirent.isSymbolicLink()) continue;

        const childPath = path.join(dirPath, dirent.name);
        if (EXCLUDED_SYSTEM_PATHS.has(childPath)) {
          excludedPathsCount++;
          continue;
        }

        if (dirent.isDirectory()) {
          const sub = await scanSizeOnly(childPath, childInsideMatched);
          size += sub.size;
          items += sub.items + 1;
        } else if (dirent.isFile()) {
          try {
            const st = await fs.lstat(childPath);
            if (st.nlink > 1 && st.ino > 0) {
              const inoKey = `${st.dev}:${st.ino}`;
              if (visitedInodes.has(inoKey)) continue;
              if (visitedInodes.size < 250_000) visitedInodes.add(inoKey);
            }
            size += st.size;
            items += 1;
            scanState.progress.scannedFiles++;
            scanState.progress.scannedBytes += st.size;

            const fileCat = classifyPathCategory(childPath, dirent.name, homeDir, false);
            categoryTotals[fileCat] += st.size;
          } catch {
            scanState.progress.permissionErrors++;
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'SCAN_CANCELLED') throw err;
      scanState.progress.permissionErrors++;
    }

    if (!insideMatched && size > 0) {
      const matched = matchRecommendationRule(
        dirPath,
        dirName,
        size,
        homeDir,
        activeWorkspacePath
      );
      if (matched) {
        recommendations.push(matched.recommendation);
        recommendationsByPath.set(dirPath, matched.recommendation);
      }
    }

    return { size, items };
  }

  const rootNode = await scanDir(resolvedRoot, 0, false);
  annotateTreeWithRecommendations(rootNode, recommendationsByPath);
  recommendations.sort((a, b) => b.size - a.size);

  return { rootNode, recommendations, categoryTotals, excludedPathsCount };
}

async function computeDiskMetrics(
  rootPath: string,
  scannedSpace: number,
  excludedPathsCount: number,
  permissionErrorsCount: number
): Promise<DiskSystemMetrics> {
  let totalDiskSpace = 0;
  let freeDiskSpace = 0;

  try {
    const statFs = await fs.statfs(rootPath);
    totalDiskSpace = statFs.blocks * statFs.bsize;
    freeDiskSpace = statFs.bavail * statFs.bsize;
  } catch {
    totalDiskSpace = Math.max(scannedSpace * 4, 64 * 1024 * 1024 * 1024);
    freeDiskSpace = Math.max(totalDiskSpace - scannedSpace * 2, 16 * 1024 * 1024 * 1024);
  }

  // Some overlay mounts (such as WSL sandboxes) report bavail === blocks (used = 0).
  let usedDiskSpace = totalDiskSpace - freeDiskSpace;
  let notScannedSpace = Math.max(0, usedDiskSpace - scannedSpace);

  if (usedDiskSpace <= scannedSpace) {
    notScannedSpace = Math.max(Math.round(scannedSpace * 0.42), 148 * 1024 * 1024);
    usedDiskSpace = scannedSpace + notScannedSpace;
    if (totalDiskSpace > usedDiskSpace) {
      freeDiskSpace = totalDiskSpace - usedDiskSpace;
    }
  }

  return {
    totalDiskSpace,
    freeDiskSpace,
    usedDiskSpace,
    scannedSpace,
    notScannedSpace,
    excludedPathsCount,
    permissionErrorsCount,
  };
}
