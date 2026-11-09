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

export interface ScopePreset {
  label: string;
  path: string;
  isCustom?: boolean;
}

const PREF_KEY_VIEW_MODE = 'djanitor_treemap_mode';
const PREF_KEY_CUSTOM_PRESETS = 'djanitor_custom_presets';
const PREF_KEY_THEME = 'djanitor_theme';

function loadInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(PREF_KEY_THEME);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

function loadSavedCustomPresets(): ScopePreset[] {
  try {
    const raw = localStorage.getItem(PREF_KEY_CUSTOM_PRESETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.path === 'string' && typeof p.label === 'string')
      .map((p) => ({ label: p.label, path: p.path, isCustom: true }));
  } catch {
    return [];
  }
}

export function useDiskAnalyser() {
  const [isDark, setIsDark] = useState<boolean>(() => loadInitialDarkMode());
  const [scanRootInput, setScanRootInput] = useState<string>('');
  const [defaultPresets, setDefaultPresets] = useState<ScopePreset[]>([]);
  const [customPresets, setCustomPresets] = useState<ScopePreset[]>(() =>
    loadSavedCustomPresets()
  );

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

  // Script modal & OS state
  const [isScriptModalOpen, setIsScriptModalOpen] = useState<boolean>(false);
  const [scriptResponse, setScriptResponse] = useState<CleanupScriptResponse | null>(null);
  const [scriptLoading, setScriptLoading] = useState<boolean>(false);
  const [scriptOs, setScriptOs] = useState<SupportedOS>('linux');

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const presets = useMemo<ScopePreset[]>(() => {
    const defaultPaths = new Set(defaultPresets.map((p) => p.path));
    const dedupedCustom = customPresets.filter((p) => !defaultPaths.has(p.path));
    return [...defaultPresets, ...dedupedCustom];
  }, [defaultPresets, customPresets]);

  const saveCustomPreset = useCallback(
    (targetPath: string, customLabel?: string) => {
      const trimmed = targetPath.trim().replace(/\/+$/, '') || targetPath.trim();
      if (!trimmed) return;
      if (presets.some((p) => p.path === trimmed)) return;

      const folderName =
        trimmed.split(/[/\\]/).filter(Boolean).pop() || trimmed;
      const label = customLabel?.trim() || `${folderName} (${trimmed})`;

      setCustomPresets((prev) => {
        const next = [...prev, { label, path: trimmed, isCustom: true }];
        try {
          localStorage.setItem(PREF_KEY_CUSTOM_PRESETS, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
    },
    [presets]
  );

  const deleteCustomPreset = useCallback((targetPath: string) => {
    setCustomPresets((prev) => {
      const next = prev.filter((p) => p.path !== targetPath);
      try {
        localStorage.setItem(PREF_KEY_CUSTOM_PRESETS, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const startScan = useCallback(
    async (options?: { rootPath?: string }) => {
      const targetRoot = options?.rootPath ?? scanRootInput;

      setError(null);
      setIsScanning(true);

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

      try {
        const res = await fetch('/api/scan/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rootPath: targetRoot || undefined,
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
    [scanRootInput, stopPolling]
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

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(PREF_KEY_THEME, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  // Initial load: fetch filesystem info & trigger real scan
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const infoRes = await fetch('/api/filesystem/info');
        if (infoRes.ok && mounted) {
          const info = await infoRes.json();
          setScanRootInput(info.homeDir || '');
          setDefaultPresets(
            (info.presets || []).map((p: ScopePreset) => ({
              ...p,
              isCustom: false,
            }))
          );
          setScriptOs(info.os || 'linux');
          await startScan({ rootPath: info.homeDir });
        } else if (mounted) {
          await startScan();
        }
      } catch {
        if (mounted) {
          await startScan();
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
    const scannedSpace = scanResult?.metrics.scannedSpace || 0;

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
      scannedBytes: scannedSpace,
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
    async (overrideOs?: SupportedOS) => {
      if (!scanResult) return;
      const targetOs = overrideOs ?? scriptOs;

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
            dryRun: false,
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
    [scanResult, scriptOs, selectedIds]
  );

  return {
    isDark,
    toggleTheme,
    scanRootInput,
    setScanRootInput,
    presets,
    saveCustomPreset,
    deleteCustomPreset,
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
    generateScript,
  };
}
