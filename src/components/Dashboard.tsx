import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  FolderOpen,
  Loader2,
  Moon,
  RefreshCw,
  Square,
  Sun,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useDiskAnalyser } from '../hooks/useDiskAnalyser';
import type { SupportedOS } from '../types';
import { formatBytes, formatNumber } from '../utils/format';
import { CleanupScriptModal } from './CleanupScriptModal';
import { DjanitorLogo } from './DjanitorLogo';
import { FileExplorer } from './FileExplorer';
import { RecommendationPanel } from './RecommendationPanel';
import { StorageSummary } from './StorageSummary';

const OS_LABEL: Record<SupportedOS, string> = {
  linux: 'Linux',
  darwin: 'macOS',
  win32: 'Windows',
};

export function Dashboard() {
  const {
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
    highlightedPath,
    navigateToPath,
    navigateUp,
    colorMode,
    handleColorModeChange,
    categoryFilter,
    setCategoryFilter,
    recommendations,
    allSafeSelected,
    selectedIds,
    selectionStats,
    summaryMetrics,
    toggleRecommendation,
    toggleCategoryRecommendations,
    selectAllSafe,
    clearSelection,
    isScriptModalOpen,
    setIsScriptModalOpen,
    scriptResponse,
    scriptLoading,
    scriptOs,
    setScriptOs,
    generateScript,
  } = useDiskAnalyser();

  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const scopeDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!scopeMenuOpen) return;

    function handleOutsideClick(e: MouseEvent) {
      if (scopeDropdownRef.current && !scopeDropdownRef.current.contains(e.target as Node)) {
        setScopeMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setScopeMenuOpen(false);
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [scopeMenuOpen]);

  const normalizedInput = scanRootInput.trim().replace(/\/+$/, '') || scanRootInput.trim();
  const matchedPreset = presets.find(
    (p) => (p.path.replace(/\/+$/, '') || p.path) === normalizedInput
  );
  const canSavePreset = Boolean(normalizedInput && !matchedPreset);
  const canDeletePreset = Boolean(matchedPreset?.isCustom);

  const osLabel = OS_LABEL[scanResult?.os || 'linux'];
  const scanSeconds = scanResult
    ? scanResult.durationMs < 100
      ? `${scanResult.durationMs}ms`
      : `${(scanResult.durationMs / 1000).toFixed(2)}s`
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Frosted sticky header */}
      <header className="sticky top-0 z-30 bg-[var(--bg-header)] backdrop-blur-md border-b border-[var(--border-subtle)]">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-3">
          {/* Brand + compact scan metadata */}
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="flex items-center text-[var(--text-primary)] leading-none">
              <span className="sr-only">djanitor</span>
              <DjanitorLogo />
            </h1>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--text-tertiary)] tabular-nums">
              <span>{osLabel}</span>
              {scanSeconds && (
                <>
                  <span aria-hidden="true">|</span>
                  <span>{scanSeconds}</span>
                </>
              )}
              {scanResult?.engine === 'rust' && (
                <>
                  <span aria-hidden="true">|</span>
                  <span>Rust core</span>
                </>
              )}
            </span>
          </div>

          {/* Spotlight path bar + actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              ref={scopeDropdownRef}
              className="relative flex items-center bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus-within:border-[var(--border-strong)] rounded-xl p-1 shadow-2xs transition-colors duration-150"
            >
              <button
                type="button"
                aria-expanded={scopeMenuOpen}
                aria-haspopup="menu"
                onClick={() => setScopeMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 ps-2.5 pe-2 py-1 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer shrink-0"
              >
                <span>{matchedPreset ? matchedPreset.label.split(' (')[0] : 'Folder'}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" strokeWidth={1.75} />
              </button>

              <span className="h-4 w-px bg-[var(--border-subtle)] mx-1 shrink-0" aria-hidden="true" />

              {scopeMenuOpen && (
                <div
                  role="menu"
                  className="animate-popover surface-popover absolute start-0 top-full mt-2 w-80 rounded-xl z-40 p-1.5 text-xs overscroll-contain max-h-80 overflow-y-auto"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-tertiary)]">
                    Locations
                  </div>
                  {presets
                    .filter((p) => !p.isCustom)
                    .map((preset) => {
                      const isCurrent = preset.path === normalizedInput;
                      return (
                        <button
                          key={preset.path}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setScanRootInput(preset.path);
                            setScopeMenuOpen(false);
                            startScan({ rootPath: preset.path });
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg text-start flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer ${
                            isCurrent
                              ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{preset.label}</div>
                            <div className="text-[11px] font-mono text-[var(--text-tertiary)] truncate">
                              {preset.path}
                            </div>
                          </div>
                        </button>
                      );
                    })}

                  <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)]">
                    <div className="px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[var(--text-tertiary)]">
                        Saved folders
                      </span>
                      {canSavePreset && (
                        <button
                          type="button"
                          onClick={() => saveCustomPreset(scanRootInput)}
                          className="text-[11px] font-medium text-[var(--safe-text)] hover:underline underline-offset-4 cursor-pointer"
                        >
                          Save current
                        </button>
                      )}
                    </div>

                    {presets.filter((p) => p.isCustom).length === 0 ? (
                      <p className="px-2.5 py-2 text-[11px] text-[var(--text-tertiary)]">
                        Enter any path and bookmark it for quick access.
                      </p>
                    ) : (
                      presets
                        .filter((p) => p.isCustom)
                        .map((preset) => {
                          const isCurrent = preset.path === normalizedInput;
                          return (
                            <div
                              key={preset.path}
                              className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 hover:bg-[var(--bg-subtle)] transition-colors duration-100 ${
                                isCurrent ? 'bg-[var(--bg-subtle)]' : ''
                              }`}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setScanRootInput(preset.path);
                                  setScopeMenuOpen(false);
                                  startScan({ rootPath: preset.path });
                                }}
                                className="flex-1 min-w-0 text-start cursor-pointer"
                              >
                                <div className="font-medium text-[var(--text-primary)] truncate">
                                  {preset.label.split(' (')[0]}
                                </div>
                                <div className="text-[11px] font-mono text-[var(--text-tertiary)] truncate">
                                  {preset.path}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteCustomPreset(preset.path);
                                }}
                                aria-label={`Remove saved folder ${preset.path}`}
                                title="Remove saved folder"
                                className="p-1.5 rounded-md text-[var(--text-tertiary)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors duration-150 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center min-w-0">
                <FolderOpen
                  className="w-3.5 h-3.5 text-[var(--text-tertiary)] ms-1.5 pointer-events-none shrink-0"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={scanRootInput}
                  onChange={(e) => setScanRootInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isScanning) {
                      startScan({ rootPath: scanRootInput });
                    }
                  }}
                  placeholder="/home/user"
                  aria-label="Folder path to scan"
                  className="w-40 sm:w-56 px-2 py-1 text-base sm:text-xs font-mono bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                />

                {canSavePreset && (
                  <button
                    type="button"
                    onClick={() => saveCustomPreset(scanRootInput)}
                    aria-label="Save folder preset"
                    title="Save folder preset"
                    className="btn-press inline-flex items-center justify-center w-7 h-7 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
                  >
                    <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}

                {canDeletePreset && matchedPreset && (
                  <button
                    type="button"
                    onClick={() => deleteCustomPreset(matchedPreset.path)}
                    aria-label="Remove saved folder preset"
                    title="Remove saved folder preset"
                    className="btn-press inline-flex items-center justify-center w-7 h-7 rounded-lg text-[var(--safe-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] cursor-pointer shrink-0"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>

            {isScanning ? (
              <button
                type="button"
                onClick={cancelScan}
                className="btn-press inline-flex items-center gap-1.5 ps-3 pe-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)] cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startScan({ rootPath: scanRootInput })}
                className="btn-press inline-flex items-center gap-1.5 ps-3 pe-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Scan
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="btn-press relative inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
            >
              <span className="relative w-4 h-4">
                <Sun
                  className={`w-4 h-4 absolute inset-0 icon-swap-item ${
                    isDark ? 'icon-swap-visible' : 'icon-swap-hidden'
                  }`}
                  strokeWidth={1.75}
                />
                <Moon
                  className={`w-4 h-4 absolute inset-0 icon-swap-item ${
                    isDark ? 'icon-swap-hidden' : 'icon-swap-visible'
                  }`}
                  strokeWidth={1.75}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Live scan status */}
        <div role="status" aria-live="polite">
          {isScanning && (
            <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-4 sm:px-6 py-2 text-xs">
              <div className="max-w-[1480px] mx-auto flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin text-[var(--text-secondary)] shrink-0"
                    strokeWidth={1.75}
                  />
                  <span className="font-medium text-[var(--text-primary)]">Scanning…</span>
                  {progress?.currentPath && (
                    <span className="text-[var(--text-tertiary)] font-mono truncate max-w-md text-[11px]">
                      {progress.currentPath}
                    </span>
                  )}
                </div>

                {progress && (
                  <div className="flex items-center gap-3 text-[11px] tabular-nums text-[var(--text-secondary)] shrink-0">
                    <span>{formatNumber(progress.scannedDirs)} folders</span>
                    <span>{formatNumber(progress.scannedFiles)} files</span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {formatBytes(progress.scannedBytes)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main workspace */}
      <main className="flex-1 max-w-[1480px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-[var(--danger-bg)] border border-[var(--danger-border)] px-4 py-3 flex items-center justify-between gap-3 text-xs text-[var(--danger-text)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => startScan()}
              className="btn-press px-3 py-1 rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <StorageSummary
          currentFreeBytes={summaryMetrics.currentFreeBytes}
          totalDiskBytes={summaryMetrics.totalDiskBytes}
          scannedBytes={summaryMetrics.scannedBytes}
          freeAfterCleanupBytes={summaryMetrics.freeAfterCleanupBytes}
          recoverableSelectedBytes={summaryMetrics.recoverableSelectedBytes}
          safeToRemoveBytes={summaryMetrics.safeToRemoveBytes}
          safeCount={summaryMetrics.safeCount}
          allSafeSelected={allSafeSelected}
          needsReviewBytes={summaryMetrics.needsReviewBytes}
          reviewCount={summaryMetrics.reviewCount}
          notScannedBytes={summaryMetrics.notScannedBytes}
          excludedCount={summaryMetrics.excludedCount}
          permissionErrorsCount={summaryMetrics.permissionErrorsCount}
          onSelectSafeItems={selectAllSafe}
        />

        {scanResult && activeNode ? (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
            <FileExplorer
              activeNode={activeNode}
              breadcrumbs={breadcrumbs}
              homeDir={scanResult.homeDir}
              colorMode={colorMode}
              onColorModeChange={handleColorModeChange}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              selectedRecommendationIds={selectedIds}
              highlightedPath={highlightedPath}
              onNavigateToPath={navigateToPath}
              onNavigateUp={navigateUp}
            />

            <RecommendationPanel
              recommendations={recommendations}
              allSafeSelected={allSafeSelected}
              selectedIds={selectedIds}
              deduplicatedSelectedBytes={selectionStats.deduplicatedBytes}
              rawSelectedBytes={selectionStats.rawTotalBytes}
              categoryFilter={categoryFilter}
              homeDir={scanResult.homeDir}
              onToggleRecommendation={toggleRecommendation}
              onToggleCategory={toggleCategoryRecommendations}
              onSelectAllSafe={selectAllSafe}
              onClearSelection={clearSelection}
              onGenerateScript={() => generateScript(scriptOs)}
              onLocateInExplorer={(targetPath) => navigateToPath(targetPath, targetPath)}
            />
          </div>
        ) : (
          <div className="surface-card rounded-2xl py-20 px-6 text-center">
            <Loader2
              className="w-6 h-6 animate-spin text-[var(--text-tertiary)] mx-auto mb-3"
              strokeWidth={1.75}
            />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Scanning local storage…
            </p>
            <p className="text-xs text-[var(--text-tertiary)] mt-1">
              Measuring folder sizes and looking for package caches and build artifacts.
            </p>
          </div>
        )}
      </main>

      <CleanupScriptModal
        isOpen={isScriptModalOpen}
        onClose={() => setIsScriptModalOpen(false)}
        scriptResponse={scriptResponse}
        loading={scriptLoading}
        targetOs={scriptOs}
        onChangeOs={(newOs) => {
          setScriptOs(newOs);
          generateScript(newOs);
        }}
      />
    </div>
  );
}
