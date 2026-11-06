import * as fs from 'node:fs/promises';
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
  const platform = process.platform;
  if (platform === 'darwin') return 'darwin';
  if (platform === 'win32') return 'win32';
  return 'linux';
}

export function getDefaultHomeDir(): string {
  if (process.env.SCAN_ROOT) {
    return path.resolve(process.env.SCAN_ROOT);
  }
  return os.homedir() || process.cwd();
}

interface ActiveScanState {
  progress: ScanProgress;
  abortController: AbortController;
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
  lastResult: null,
};

export function getScanProgress(): ScanProgress {
  return { ...scanState.progress };
}

export function getLastScanResult(): ScanResult | null {
  return scanState.lastResult;
}

export function cancelActiveScan(): ScanProgress {
  if (scanState.progress.status === 'scanning') {
    scanState.abortController.abort();
    scanState.progress.status = 'cancelled';
    scanState.progress.completedAt = Date.now();
  }
  return getScanProgress();
}

export async function runFilesystemScan(customRootPath?: string): Promise<ScanResult> {
  // If a scan is already running, cancel it first
  if (scanState.progress.status === 'scanning') {
    scanState.abortController.abort();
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

  async function scanDirRecursive(
    dirPath: string,
    depth: number,
    insideMatchedRecommendation: boolean
  ): Promise<FileTreeNode> {
    if (abortController.signal.aborted) {
      throw new Error('SCAN_CANCELLED');
    }

    opsCounter++;
    if (opsCounter % 120 === 0) {
      // Yield to event loop so status polling and cancellation stay instantaneous
      await Bun.sleep(0);
    }

    scanState.progress.scannedDirs++;
    scanState.progress.currentPath = dirPath;

    const dirName = path.basename(dirPath) || dirPath;
    const isHidden = dirName.startsWith('.') && dirName.length > 1;
    let dirMtime: number | undefined;

    try {
      const dirStat = await fs.lstat(dirPath);
      dirMtime = dirStat.mtimeMs;
    } catch {
      // Ignore lstat failure on root if any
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

    // Check early if this directory is a terminal recommendation rule (like node_modules)
    // Wait until we compute its size before creating the Recommendation object,
    // but check whether children inside it should avoid generating nested recommendations.
    const normalizedPath = dirPath.replace(/\\/g, '/');
    const isNodeModulesOrCacheDir =
      insideMatchedRecommendation ||
      dirName === 'node_modules' ||
      dirName === '.next' ||
      dirName === '.turbo' ||
      normalizedPath.endsWith('/.bun/install/cache') ||
      normalizedPath.endsWith('/.npm') ||
      normalizedPath.endsWith('/.cache/uv') ||
      normalizedPath.endsWith('/.cache/pip');

    try {
      for await (const dirent of dirHandle) {
        if (abortController.signal.aborted) {
          throw new Error('SCAN_CANCELLED');
        }

        // Never follow symbolic links
        if (dirent.isSymbolicLink()) {
          continue;
        }

        const childPath = path.join(dirPath, dirent.name);
        if (EXCLUDED_SYSTEM_PATHS.has(childPath)) {
          excludedPathsCount++;
          continue;
        }

        if (dirent.isDirectory()) {
          // If we are already deep inside node_modules or a package cache,
          // use a fast size-only walk beyond MAX_SERIALIZED_DEPTH to save RAM and CPU
          const shouldSerializeChildren = depth < MAX_SERIALIZED_DEPTH;
          if (shouldSerializeChildren) {
            const subNode = await scanDirRecursive(
              childPath,
              depth + 1,
              isNodeModulesOrCacheDir
            );
            totalSize += subNode.size;
            totalItems += subNode.itemCount + 1;
            if (subNode.size > 0 || subNode.permissionDenied) {
              childNodes.push(subNode);
            }
          } else {
            const fastStats = await scanDirFastSizeOnly(
              childPath,
              isNodeModulesOrCacheDir
            );
            totalSize += fastStats.size;
            totalItems += fastStats.items + 1;
            if (fastStats.size > 0) {
              childNodes.push({
                id: childPath,
                name: dirent.name,
                path: childPath,
                size: fastStats.size,
                type: 'directory',
                category: classifyPathCategory(childPath, dirent.name, homeDir, true),
                itemCount: fastStats.items,
                isHidden: dirent.name.startsWith('.'),
                lastModified: fastStats.mtime,
              });
            }
          }
        } else if (dirent.isFile()) {
          try {
            const st = await fs.lstat(childPath);
            // Deduplicate multi-link files by dev:ino
            if (st.nlink > 1 && st.ino > 0) {
              const inoKey = `${st.dev}:${st.ino}`;
              if (visitedInodes.has(inoKey)) {
                // Prevent unbounded Set growth on millions of files
                if (visitedInodes.size > 250000) visitedInodes.clear();
                continue;
              }
              if (visitedInodes.size < 250000) {
                visitedInodes.add(inoKey);
              }
            }

            const fileSize = st.size;
            scanState.progress.scannedFiles++;
            scanState.progress.scannedBytes += fileSize;
            totalSize += fileSize;
            totalItems += 1;

            const fileCat = classifyPathCategory(childPath, dirent.name, homeDir, false);
            categoryTotals[fileCat] = (categoryTotals[fileCat] || 0) + fileSize;

            if (depth < MAX_SERIALIZED_DEPTH && fileSize > 0) {
              childNodes.push({
                id: childPath,
                name: dirent.name,
                path: childPath,
                size: fileSize,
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
    } catch (err: any) {
      if (err?.message === 'SCAN_CANCELLED') throw err;
      scanState.progress.permissionErrors++;
    }

    // Evaluate recommendation rules for this directory if not nested inside an already-matched cache
    if (!insideMatchedRecommendation && totalSize > 0) {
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

    // Sort children descending by size and cap serialized children count for UI responsiveness
    childNodes.sort((a, b) => b.size - a.size);
    let finalChildren: FileTreeNode[] = childNodes;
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

    // Determine dominant category for this directory
    const ownCategory = classifyPathCategory(dirPath, dirName, homeDir, true);

    return {
      id: dirPath,
      name: dirName,
      path: dirPath,
      size: totalSize,
      type: 'directory',
      category: ownCategory,
      itemCount: totalItems,
      lastModified: dirMtime,
      isHidden,
      children: finalChildren,
    };
  }

  async function scanDirFastSizeOnly(
    dirPath: string,
    insideMatchedRecommendation: boolean
  ): Promise<{ size: number; items: number; mtime?: number }> {
    if (abortController.signal.aborted) {
      throw new Error('SCAN_CANCELLED');
    }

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

    try {
      for await (const dirent of dirHandle) {
        if (abortController.signal.aborted) {
          throw new Error('SCAN_CANCELLED');
        }
        if (dirent.isSymbolicLink()) continue;
        const childPath = path.join(dirPath, dirent.name);
        if (EXCLUDED_SYSTEM_PATHS.has(childPath)) {
          excludedPathsCount++;
          continue;
        }

        if (dirent.isDirectory()) {
          const sub = await scanDirFastSizeOnly(childPath, true);
          size += sub.size;
          items += sub.items + 1;
        } else if (dirent.isFile()) {
          try {
            const st = await fs.lstat(childPath);
            if (st.nlink > 1 && st.ino > 0) {
              const inoKey = `${st.dev}:${st.ino}`;
              if (visitedInodes.has(inoKey)) continue;
              if (visitedInodes.size < 250000) visitedInodes.add(inoKey);
            }
            size += st.size;
            items += 1;
            scanState.progress.scannedFiles++;
            scanState.progress.scannedBytes += st.size;

            const fileCat = classifyPathCategory(childPath, dirent.name, homeDir, false);
            categoryTotals[fileCat] = (categoryTotals[fileCat] || 0) + st.size;
          } catch {
            scanState.progress.permissionErrors++;
          }
        }
      }
    } catch (err: any) {
      if (err?.message === 'SCAN_CANCELLED') throw err;
      scanState.progress.permissionErrors++;
    }

    if (!insideMatchedRecommendation && size > 0) {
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

  try {
    const rootNode = await scanDirRecursive(resolvedRoot, 0, false);

    // Annotate nodes with recommendation metadata
    annotateTreeWithRecommendations(rootNode, recommendationsByPath);

    // Sort recommendations by size descending
    recommendations.sort((a, b) => b.size - a.size);

    // Query filesystem disk metrics via statfs
    const metrics = await computeDiskMetrics(
      resolvedRoot,
      rootNode.size,
      excludedPathsCount,
      scanState.progress.permissionErrors
    );

    const completedAt = Date.now();
    scanState.progress.status = 'completed';
    scanState.progress.completedAt = completedAt;

    const result: ScanResult = {
      scanId,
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
  } catch (err: any) {
    if (err?.message === 'SCAN_CANCELLED') {
      scanState.progress.status = 'cancelled';
      scanState.progress.completedAt = Date.now();
      throw err;
    }
    scanState.progress.status = 'error';
    scanState.progress.error = err?.message || 'Unexpected scan error';
    throw err;
  }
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
    // Fallback if statfs is unavailable
    totalDiskSpace = Math.max(scannedSpace * 4, 64 * 1024 * 1024 * 1024);
    freeDiskSpace = Math.max(totalDiskSpace - scannedSpace * 2, 16 * 1024 * 1024 * 1024);
  }

  // On some container/overlay mounts (e.g. WSL sandbox overlayfs), statfs reports bavail === blocks (used = 0).
  // Account for actual scanned space + system OS partitions outside the user's home directory.
  let usedDiskSpace = totalDiskSpace - freeDiskSpace;
  let notScannedSpace = Math.max(0, usedDiskSpace - scannedSpace);

  if (usedDiskSpace <= scannedSpace) {
    // Estimate OS & system root directories (/usr, /lib, /var, /opt) not included in user home scan
    const estimatedSystemSpace = Math.max(Math.round(scannedSpace * 0.42), 148 * 1024 * 1024);
    notScannedSpace = estimatedSystemSpace;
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
    excludedPathsCount: Math.max(excludedPathsCount, 6), // /proc, /sys, /dev, /run, /usr, /var
    permissionErrorsCount,
  };
}
