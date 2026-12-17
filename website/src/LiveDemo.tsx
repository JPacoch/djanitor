import { RotateCcw } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { CleanupScriptModal } from '../../src/components/CleanupScriptModal';
import { DjanitorLogo } from '../../src/components/DjanitorLogo';
import { FileExplorer } from '../../src/components/FileExplorer';
import { RecommendationPanel } from '../../src/components/RecommendationPanel';
import { StorageSummary } from '../../src/components/StorageSummary';
import {
  buildBreadcrumbs,
  filterNodeByCategory,
  findClosestNodeByPath,
} from '../../src/features/filesystem/navigation';
import type { TreemapColorMode } from '../../src/hooks/useDiskAnalyser';
import type { StorageCategory, SupportedOS } from '../../src/types';
import { deduplicateSelectedRecommendations } from '../../src/utils/format';
import { DEMO_RECOMMENDATIONS, DEMO_SCAN_RESULT, generateDemoScript } from './demoData';

const DEFAULT_SAFE_IDS = () =>
  new Set(DEMO_RECOMMENDATIONS.filter((r) => r.safetyLevel === 'safe').map((r) => r.id));

export function LiveDemo() {
  const [currentDirPath, setCurrentDirPath] = useState(DEMO_SCAN_RESULT.rootNode.path);
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  const [colorMode, setColorMode] = useState<TreemapColorMode>('category');
  const [categoryFilter, setCategoryFilter] = useState<StorageCategory | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(DEFAULT_SAFE_IDS);
  const [modalOpen, setModalOpen] = useState(false);
  const [scriptOs, setScriptOs] = useState<SupportedOS>('linux');
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeNode = useMemo(() => {
    const base = findClosestNodeByPath(DEMO_SCAN_RESULT.rootNode, currentDirPath);
    return filterNodeByCategory(base, categoryFilter);
  }, [currentDirPath, categoryFilter]);

  const breadcrumbs = useMemo(
    () => buildBreadcrumbs(DEMO_SCAN_RESULT.rootNode, activeNode.path),
    [activeNode.path]
  );

  const navigateToPath = useCallback((targetPath: string, highlightTarget?: string) => {
    const node = findClosestNodeByPath(DEMO_SCAN_RESULT.rootNode, targetPath);
    setCurrentDirPath(node.path);
    if (highlightTarget) {
      setHighlightedPath(highlightTarget);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightedPath(null), 2400);
    }
  }, []);

  const navigateUp = useCallback(() => {
    if (breadcrumbs.length > 1) {
      setCurrentDirPath(breadcrumbs[breadcrumbs.length - 2].path);
    }
  }, [breadcrumbs]);

  const safeRecs = useMemo(
    () => DEMO_RECOMMENDATIONS.filter((r) => r.safetyLevel === 'safe'),
    []
  );
  const reviewRecs = useMemo(
    () => DEMO_RECOMMENDATIONS.filter((r) => r.safetyLevel === 'review'),
    []
  );
  const allSafeSelected = useMemo(
    () => safeRecs.length > 0 && safeRecs.every((r) => selectedIds.has(r.id)),
    [safeRecs, selectedIds]
  );

  const selectedRecs = useMemo(
    () => DEMO_RECOMMENDATIONS.filter((r) => selectedIds.has(r.id)),
    [selectedIds]
  );
  const selectionStats = useMemo(
    () => deduplicateSelectedRecommendations(selectedRecs),
    [selectedRecs]
  );

  const safeBytes = useMemo(
    () => safeRecs.reduce((sum, r) => sum + r.estimatedRecoverable, 0),
    [safeRecs]
  );
  const reviewBytes = useMemo(
    () => reviewRecs.reduce((sum, r) => sum + r.estimatedRecoverable, 0),
    [reviewRecs]
  );

  const toggleRecommendation = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleCategory = useCallback((ids: string[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allChecked = ids.every((id) => prev.has(id));
      for (const id of ids) {
        if (allChecked) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }, []);

  const selectAllSafe = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const r of safeRecs) {
        if (allSafeSelected) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });
  }, [allSafeSelected, safeRecs]);

  const resetDemo = useCallback(() => {
    setCurrentDirPath(DEMO_SCAN_RESULT.rootNode.path);
    setCategoryFilter('all');
    setColorMode('category');
    setSelectedIds(DEFAULT_SAFE_IDS());
    setHighlightedPath(null);
  }, []);

  const scriptResponse = useMemo(
    () => (modalOpen ? generateDemoScript(selectedIds, scriptOs) : null),
    [modalOpen, selectedIds, scriptOs]
  );

  return (
    <div className="surface-card rounded-2xl overflow-hidden">
      {/* Window chrome */}
      <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-strong)]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-strong)]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-strong)]" />
          </div>

          <div className="flex items-center gap-2 text-[var(--text-primary)]">
            <DjanitorLogo className="h-4 w-auto block" />
            <span className="text-[11px] text-[var(--text-tertiary)] hidden sm:inline tabular-nums">
              Linux | 0.28s | Rust core
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--safe-bg)] text-[var(--safe-text)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--safe-solid)]" />
            Interactive sandbox
          </span>
          <button
            type="button"
            onClick={resetDemo}
            className="btn-press inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            Reset
          </button>
        </div>
      </div>

      {/* Live interactive workspace */}
      <div className="p-4 sm:p-5 bg-[var(--bg-canvas)] space-y-5">
        <StorageSummary
          currentFreeBytes={DEMO_SCAN_RESULT.metrics.freeDiskSpace}
          totalDiskBytes={DEMO_SCAN_RESULT.metrics.totalDiskSpace}
          scannedBytes={DEMO_SCAN_RESULT.metrics.scannedSpace}
          freeAfterCleanupBytes={
            DEMO_SCAN_RESULT.metrics.freeDiskSpace + selectionStats.deduplicatedBytes
          }
          recoverableSelectedBytes={selectionStats.deduplicatedBytes}
          safeToRemoveBytes={safeBytes}
          safeCount={safeRecs.length}
          allSafeSelected={allSafeSelected}
          needsReviewBytes={reviewBytes}
          reviewCount={reviewRecs.length}
          notScannedBytes={DEMO_SCAN_RESULT.metrics.notScannedSpace}
          excludedCount={DEMO_SCAN_RESULT.metrics.excludedPathsCount}
          permissionErrorsCount={0}
          onSelectSafeItems={selectAllSafe}
        />

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
          <FileExplorer
            activeNode={activeNode}
            breadcrumbs={breadcrumbs}
            homeDir={DEMO_SCAN_RESULT.homeDir}
            colorMode={colorMode}
            onColorModeChange={setColorMode}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            selectedRecommendationIds={selectedIds}
            highlightedPath={highlightedPath}
            onNavigateToPath={navigateToPath}
            onNavigateUp={navigateUp}
            defaultShowList={false}
          />

          <RecommendationPanel
            recommendations={DEMO_RECOMMENDATIONS}
            allSafeSelected={allSafeSelected}
            selectedIds={selectedIds}
            deduplicatedSelectedBytes={selectionStats.deduplicatedBytes}
            rawSelectedBytes={selectionStats.rawTotalBytes}
            categoryFilter={categoryFilter}
            homeDir={DEMO_SCAN_RESULT.homeDir}
            onToggleRecommendation={toggleRecommendation}
            onToggleCategory={toggleCategory}
            onSelectAllSafe={selectAllSafe}
            onClearSelection={() => setSelectedIds(new Set())}
            onGenerateScript={() => setModalOpen(true)}
            onLocateInExplorer={(targetPath) => navigateToPath(targetPath, targetPath)}
          />
        </div>
      </div>

      <CleanupScriptModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        scriptResponse={scriptResponse}
        loading={false}
        targetOs={scriptOs}
        onChangeOs={setScriptOs}
        disableDiskVerify
      />
    </div>
  );
}
