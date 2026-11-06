import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildBreadcrumbs,
  filterNodeByCategory,
  findClosestNodeByPath,
} from '../features/filesystem/navigation';
import type {
  CleanupScriptResponse,
  FileTreeNode,
  ScanProgress,
  ScanResult,
  StorageCategory,
  SupportedOS,
} from '../types';
import { deduplicateSelectedRecommendations } from '../utils/format';

export type TreemapColorMode = 'category' | 'cleanup';

const PREF_KEY_VIEW_MODE = 'sys_alert_treemap_mode';

export function useDiskAnalyser() {
  const [scanMode, setScanMode] = useState<'real' | 'demo'>('real');
  const [scanRootInput, setScanRootInput] = useState<string>('');
  const [presets, setPresets] = useState<{ label: string; path: string }[]>([]);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Explorer navigation & view preferences
  const [currentDirPath, setCurrentDirPath] = useState<string>('');
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  const [colorMode, setColorMode] = useState<TreemapColorMode>(() => {
    try {
      const saved = localStorage.getItem(PREF_KEY_VIEW_MODE);
      return saved === 'cleanup' ? 'cleanup' : 'category';
    } catch {
      return 'category';
    }
  });
  const [categoryFilter, setCategoryFilter] = useState<StorageCategory | 'all'>('all');

  // Recommendations selection state (never persisted as auto-delete permission)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Script modal state
  const [isScriptModalOpen, setIsScriptModalOpen] = useState<boolean>(false);
  const [scriptResponse, setScriptResponse] = useState<CleanupScriptResponse | null>(null);
  const [scriptLoading, setScriptLoading] = useState<boolean>(false);
  const [scriptOs, setScriptOs] = useState<SupportedOS>('linux');
  const [scriptDryRun, setScriptDryRun] = useState<boolean>(false);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const startScan = useCallback(
    async (options?: { rootPath?: string; mode?: 'real' | 'demo' }) => {
      const targetMode = options?.mode ?? scanMode;
      const targetRoot = options?.rootPath ?? scanRootInput;

      setError(null);
      setIsScanning(true);

      if (targetMode === 'real') {
        stopPolling();
        pollTimerRef.current = setInterval(async () => {
          try {
            const res = await fetch('/api/scan/status');
            if (res.ok) {
              const data = await res.json();
              if (data.progress) {
                setProgress(data.progress);
              }
            }
          } catch {
            // Ignore transient poll error
          }
        }, 300);
      }

      try {
        const res = await fetch('/api/scan/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rootPath: targetRoot || undefined,
            mode: targetMode,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Scan failed');
        }

        if (data.cancelled) {
          setProgress(data.progress);
          setIsScanning(false);
          return;
        }

        const result = data as ScanResult;
        setScanResult(result);
        setCurrentDirPath(result.rootNode.path);
        setScriptOs(result.os);

        // Pre-select safe items by default so the user immediately sees "Free after cleanup" impact
        const defaultSafeIds = new Set(
          result.recommendations
            .filter((r) => r.safetyLevel === 'safe')
            .map((r) => r.id)
        );
        setSelectedIds(defaultSafeIds);
      } catch (err: any) {
        setError(err?.message || 'Failed to scan filesystem');
      } finally {
        stopPolling();
        setIsScanning(false);
      }
    },
    [scanMode, scanRootInput, stopPolling]
  );

  const cancelScan = useCallback(async () => {
    stopPolling();
    try {
      const res = await fetch('/api/scan/cancel', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setProgress(data.progress);
      }
    } catch {
      // Ignore error
    } finally {
      setIsScanning(false);
    }
  }, [stopPolling]);

  // Initial load: fetch filesystem info & trigger real scan
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const infoRes = await fetch('/api/filesystem/info');
        if (infoRes.ok && mounted) {
          const info = await infoRes.json();
          setScanRootInput(info.homeDir || '');
          setPresets(info.presets || []);
          setScriptOs(info.os || 'linux');
          await startScan({ rootPath: info.homeDir, mode: 'real' });
        } else if (mounted) {
          await startScan({ mode: 'real' });
        }
      } catch {
        if (mounted) {
          await startScan({ mode: 'real' });
        }
      }
    }
    init();
    return () => {
      mounted = false;
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleModeSwitch = useCallback(
    async (newMode: 'real' | 'demo') => {
      setScanMode(newMode);
      await startScan({ mode: newMode, rootPath: scanRootInput });
    },
    [scanRootInput, startScan]
  );

  const handleColorModeChange = useCallback((mode: TreemapColorMode) => {
    setColorMode(mode);
    try {
      localStorage.setItem(PREF_KEY_VIEW_MODE, mode);
    } catch {
      // Ignore storage error
    }
  }, []);

  // Active directory node in the explorer
  const activeNode: FileTreeNode | null = useMemo(() => {
    if (!scanResult) return null;
    const baseNode = findClosestNodeByPath(
      scanResult.rootNode,
      currentDirPath || scanResult.rootNode.path
    );
    return filterNodeByCategory(baseNode, categoryFilter);
  }, [scanResult, currentDirPath, categoryFilter]);

  const breadcrumbs = useMemo(() => {
    if (!scanResult || !activeNode) return [];
    return buildBreadcrumbs(scanResult.rootNode, activeNode.path);
  }, [scanResult, activeNode]);

  const navigateToPath = useCallback(
    (targetPath: string, highlightTarget?: string) => {
      if (!scanResult) return;
      const targetNode = findClosestNodeByPath(scanResult.rootNode, targetPath);
      setCurrentDirPath(targetNode.path);
      if (highlightTarget) {
        setHighlightedPath(highlightTarget);
        setTimeout(() => setHighlightedPath(null), 2600);
      }
    },
    [scanResult]
  );

  const navigateUp = useCallback(() => {
    if (breadcrumbs.length > 1) {
      const parent = breadcrumbs[breadcrumbs.length - 2];
      if (parent) {
        setCurrentDirPath(parent.path);
      }
    }
  }, [breadcrumbs]);

  // Recommendations & dynamic storage calculations
  const recommendations = useMemo(
    () => scanResult?.recommendations || [],
    [scanResult]
  );

  const safeRecommendations = useMemo(
    () => recommendations.filter((r) => r.safetyLevel === 'safe'),
    [recommendations]
  );

  const reviewRecommendations = useMemo(
    () => recommendations.filter((r) => r.safetyLevel === 'review'),
    [recommendations]
  );

  const selectedRecommendations = useMemo(
    () => recommendations.filter((r) => selectedIds.has(r.id)),
    [recommendations, selectedIds]
  );

  const selectionStats = useMemo(
    () => deduplicateSelectedRecommendations(selectedRecommendations),
    [selectedRecommendations]
  );

  const summaryMetrics = useMemo(() => {
    const baseFree = scanResult?.metrics.freeDiskSpace || 0;
    const totalDisk = scanResult?.metrics.totalDiskSpace || 0;
    const notScanned = scanResult?.metrics.notScannedSpace || 0;

    const safeBytes = safeRecommendations.reduce(
      (sum, r) => sum + r.estimatedRecoverable,
      0
    );
    const reviewBytes = reviewRecommendations.reduce(
      (sum, r) => sum + r.estimatedRecoverable,
      0
    );

    const recoverableSelected = selectionStats.deduplicatedBytes;
    const freeAfterCleanup = baseFree + recoverableSelected;

    return {
      currentFreeBytes: baseFree,
      totalDiskBytes: totalDisk,
      freeAfterCleanupBytes: freeAfterCleanup,
      recoverableSelectedBytes: recoverableSelected,
      safeToRemoveBytes: safeBytes,
      safeCount: safeRecommendations.length,
      needsReviewBytes: reviewBytes,
      reviewCount: reviewRecommendations.length,
      notScannedBytes: notScanned,
      excludedCount: scanResult?.metrics.excludedPathsCount || 0,
      permissionErrorsCount: scanResult?.metrics.permissionErrorsCount || 0,
    };
  }, [scanResult, safeRecommendations, reviewRecommendations, selectionStats]);

  const toggleRecommendation = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAllSafe = useCallback(() => {
    const allSafeSelected =
      safeRecommendations.length > 0 &&
      safeRecommendations.every((r) => selectedIds.has(r.id));

    if (allSafeSelected) {
      // Deselect safe items
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const r of safeRecommendations) {
          next.delete(r.id);
        }
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const r of safeRecommendations) {
          next.add(r.id);
        }
        return next;
      });
    }
  }, [safeRecommendations, selectedIds]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const generateScript = useCallback(
    async (overrideOs?: SupportedOS, overrideDryRun?: boolean) => {
      if (!scanResult) return;
      const targetOs = overrideOs ?? scriptOs;
      const dryRun = overrideDryRun ?? scriptDryRun;

      setScriptLoading(true);
      setIsScriptModalOpen(true);

      try {
        const res = await fetch('/api/cleanup/script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selectedIds: Array.from(selectedIds),
            recommendations: scanResult.recommendations,
            targetOs,
            dryRun,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as CleanupScriptResponse;
          setScriptResponse(data);
        }
      } finally {
        setScriptLoading(false);
      }
    },
    [scanResult, scriptOs, scriptDryRun, selectedIds]
  );

  return {
    scanMode,
    handleModeSwitch,
    scanRootInput,
    setScanRootInput,
    presets,
    scanResult,
    progress,
    isScanning,
    error,
    startScan,
    cancelScan,
    activeNode,
    breadcrumbs,
    currentDirPath,
    highlightedPath,
    navigateToPath,
    navigateUp,
    colorMode,
    handleColorModeChange,
    categoryFilter,
    setCategoryFilter,
    recommendations,
    safeRecommendations,
    reviewRecommendations,
    selectedIds,
    selectionStats,
    summaryMetrics,
    toggleRecommendation,
    selectAllSafe,
    clearSelection,
    isScriptModalOpen,
    setIsScriptModalOpen,
    scriptResponse,
    scriptLoading,
    scriptOs,
    setScriptOs,
    scriptDryRun,
    setScriptDryRun,
    generateScript,
  };
}
