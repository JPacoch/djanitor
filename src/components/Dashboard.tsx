import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  Clock,
  FolderOpen,
  Loader2,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useDiskAnalyser } from '../hooks/useDiskAnalyser';
import type { SupportedOS } from '../types';
import { formatBytes, formatNumber } from '../utils/format';
import { CleanupScriptModal } from './CleanupScriptModal';
import { FileExplorer } from './FileExplorer';
import { RecommendationPanel } from './RecommendationPanel';
import { StorageSummary } from './StorageSummary';

const OS_BADGE_CONFIG: Record<
  SupportedOS,
  {
    label: string;
    pillClass: string;
    dotClass: string;
    renderEmblem: () => React.ReactNode;
  }
> = {
  linux: {
    label: 'Linux',
    pillClass:
      'bg-amber-50/90 text-amber-950 border-amber-300/80 shadow-2xs',
    dotClass: 'bg-amber-500',
    renderEmblem: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className="w-3.5 h-3.5 shrink-0"
        aria-hidden="true"
      >
        {/* Stylized Linux terminal prompt >_ */}
        <rect
          x="1.5"
          y="2.5"
          width="13"
          height="11"
          rx="2.5"
          className="fill-slate-900 stroke-amber-500"
          strokeWidth="1.2"
        />
        <path
          d="M4.5 6L7 8L4.5 10"
          stroke="#F59E0B"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.2 10H11.2"
          stroke="#FDE68A"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  win32: {
    label: 'Windows',
    pillClass:
      'bg-sky-50/90 text-sky-950 border-sky-300/80 shadow-2xs',
    dotClass: 'bg-sky-500',
    renderEmblem: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className="w-3.5 h-3.5 shrink-0"
        aria-hidden="true"
      >
        {/* Custom 4-pane Windows grid emblem */}
        <rect x="2" y="2" width="5.3" height="5.3" rx="1" fill="#0284C7" />
        <rect x="8.7" y="2" width="5.3" height="5.3" rx="1" fill="#38BDF8" />
        <rect x="2" y="8.7" width="5.3" height="5.3" rx="1" fill="#38BDF8" />
        <rect x="8.7" y="8.7" width="5.3" height="5.3" rx="1" fill="#0284C7" />
      </svg>
    ),
  },
  darwin: {
    label: 'macOS',
    pillClass:
      'bg-slate-900 text-white border-slate-700 shadow-2xs',
    dotClass: 'bg-emerald-400',
    renderEmblem: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className="w-3.5 h-3.5 shrink-0"
        aria-hidden="true"
      >
        {/* Command ⌘ symbol */}
        <path
          d="M6 6V10M10 6V10M6 6H10M6 10H10M6 6V4.5C6 3.67 5.33 3 4.5 3C3.67 3 3 3.67 3 4.5C3 5.33 3.67 6 4.5 6H6ZM10 6H11.5C12.33 6 13 5.33 13 4.5C13 3.67 12.33 3 11.5 3C10.67 3 10 3.67 10 4.5V6ZM6 10H4.5C3.67 10 3 10.67 3 11.5C3 12.33 3.67 13 4.5 13C5.33 13 6 12.33 6 11.5V10ZM10 10V11.5C10 12.33 10.67 13 11.5 13C12.33 13 13 12.33 13 11.5C13 10.67 12.33 10 11.5 10H10Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
};

export const Dashboard: React.FC = () => {
  const {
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
  } = useDiskAnalyser();

  const [scopeMenuOpen, setScopeMenuOpen] = useState<boolean>(false);
  const scopeDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        scopeDropdownRef.current &&
        !scopeDropdownRef.current.contains(e.target as Node)
      ) {
        setScopeMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const normalizedInput =
    scanRootInput.trim().replace(/\/+$/, '') || scanRootInput.trim();
  const matchedPreset = presets.find(
    (p) => (p.path.replace(/\/+$/, '') || p.path) === normalizedInput
  );
  const canSaveCurrentAsPreset = Boolean(normalizedInput && !matchedPreset);
  const canDeleteCurrentPreset = Boolean(matchedPreset?.isCustom);

  const detectedOs: SupportedOS = scanResult?.os || 'linux';
  const activeOsMeta = OS_BADGE_CONFIG[detectedOs] || OS_BADGE_CONFIG.linux;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Product Header */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Pure Wordmark Typography + Subtitle + Detected System OS Pill */}
          <div className="flex flex-wrap items-baseline sm:items-center gap-3">
            <span className="font-brand text-2xl font-black tracking-tighter text-slate-950 select-none leading-none">
              djanitor
            </span>

            <span className="hidden sm:inline-block h-4 w-px bg-slate-200" />

            <p className="text-xs font-medium text-slate-500">
              Local Disk Space Analyser &amp; Safe Cleanup Assistant
            </p>

            {/* Static Detected System OS Pill */}
            <div className="flex items-center gap-2 ml-1">
              <span
                title={`Detected host operating system: ${activeOsMeta.label}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border select-none ${activeOsMeta.pillClass}`}
              >
                {activeOsMeta.renderEmblem()}
                <span>{activeOsMeta.label}</span>
              </span>

              {scanResult && (
                <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200/80 tabular-nums">
                  <Clock className="w-3 h-3 text-slate-400" />
                  {(scanResult.durationMs / 1000).toFixed(1)}s
                </span>
              )}
            </div>
          </div>

          {/* Right Controls: Scope Preset Dropdown + Path Input + Save/Delete Preset + Scan Action */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              ref={scopeDropdownRef}
              className="relative flex items-center bg-slate-50 border border-slate-200/90 rounded-lg p-0.5 focus-within:border-slate-400 focus-within:bg-white transition-colors"
            >
              {/* Custom Scope Dropdown Trigger */}
              <button
                type="button"
                onClick={() => setScopeMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 text-xs font-semibold text-slate-700 hover:text-slate-950 border-r border-slate-200 cursor-pointer shrink-0"
              >
                <span>
                  {matchedPreset
                    ? matchedPreset.label.split(' (')[0]
                    : 'Scope'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {/* Scope Presets Dropdown Menu */}
              {scopeMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 py-1.5 text-xs overflow-hidden">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Default Scopes
                  </div>
                  {presets
                    .filter((p) => !p.isCustom)
                    .map((preset) => {
                      const isCurrent = preset.path === normalizedInput;
                      return (
                        <button
                          key={preset.path}
                          type="button"
                          onClick={() => {
                            setScanRootInput(preset.path);
                            setScopeMenuOpen(false);
                            startScan({ rootPath: preset.path });
                          }}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors cursor-pointer ${
                            isCurrent ? 'bg-slate-50 font-semibold text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{preset.label}</div>
                            <div className="text-[10px] font-mono text-slate-400 truncate">
                              {preset.path}
                            </div>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                            Default
                          </span>
                        </button>
                      );
                    })}

                  {/* User Saved Custom Scopes */}
                  <div className="mt-1 pt-1 border-t border-slate-100">
                    <div className="px-3 py-1 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Saved Presets
                      </span>
                      {canSaveCurrentAsPreset && (
                        <button
                          type="button"
                          onClick={() => saveCustomPreset(scanRootInput)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                        >
                          <BookmarkPlus className="w-3 h-3" />
                          Save current path
                        </button>
                      )}
                    </div>

                    {presets.filter((p) => p.isCustom).length === 0 ? (
                      <div className="px-3 py-2 text-[11px] text-slate-400">
                        Type any path in the input and click <strong>Save</strong> to add a custom preset.
                      </div>
                    ) : (
                      presets
                        .filter((p) => p.isCustom)
                        .map((preset) => {
                          const isCurrent = preset.path === normalizedInput;
                          return (
                            <div
                              key={preset.path}
                              className={`px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors ${
                                isCurrent ? 'bg-emerald-50/40' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setScanRootInput(preset.path);
                                  setScopeMenuOpen(false);
                                  startScan({ rootPath: preset.path });
                                }}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <div className="font-medium text-slate-800 truncate">
                                  {preset.label.split(' (')[0]}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400 truncate">
                                  {preset.path}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteCustomPreset(preset.path);
                                }}
                                title="Delete saved preset"
                                className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              )}

              {/* Path Input */}
              <div className="relative flex items-center">
                <FolderOpen className="w-3.5 h-3.5 text-slate-400 ml-2.5 pointer-events-none shrink-0" />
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
                  aria-label="Directory path to scan"
                  className="w-44 sm:w-60 pl-2 pr-2 py-1 text-xs font-mono bg-transparent text-slate-800 focus:outline-none"
                />

                {/* Inline Save / Delete Preset Action inside Path Bar */}
                {canSaveCurrentAsPreset && (
                  <button
                    type="button"
                    onClick={() => saveCustomPreset(scanRootInput)}
                    title="Save this path as a scope preset"
                    className="mr-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
                  >
                    <BookmarkPlus className="w-3 h-3" />
                    Save
                  </button>
                )}

                {canDeleteCurrentPreset && matchedPreset && (
                  <button
                    type="button"
                    onClick={() => deleteCustomPreset(matchedPreset.path)}
                    title="Delete this saved preset"
                    className="mr-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 border border-slate-200 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}

                {!canSaveCurrentAsPreset && !canDeleteCurrentPreset && matchedPreset && (
                  <span
                    title="Default preset"
                    className="mr-2 text-slate-300 pointer-events-none"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            </div>

            {isScanning ? (
              <button
                type="button"
                onClick={cancelScan}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Cancel Scan
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startScan({ rootPath: scanRootInput })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white shadow-2xs transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Scan Filesystem
              </button>
            )}
          </div>
        </div>

        {/* Live Scan Progress Indicator Bar */}
        {isScanning && (
          <div className="bg-slate-900 text-white px-4 sm:px-6 py-2 text-xs border-t border-slate-800">
            <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400 shrink-0" />
                <span className="font-medium">djanitor is scanning filesystem...</span>
                {progress?.currentPath && (
                  <span className="text-slate-400 font-mono truncate max-w-md text-[11px]">
                    {progress.currentPath}
                  </span>
                )}
              </div>

              {progress && (
                <div className="flex items-center gap-4 text-[11px] tabular-nums text-slate-300 shrink-0">
                  <span>{formatNumber(progress.scannedDirs)} dirs</span>
                  <span>{formatNumber(progress.scannedFiles)} files</span>
                  <span className="text-emerald-400 font-semibold">
                    {formatBytes(progress.scannedBytes)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Error Banner */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-red-800">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                <strong>Scan error:</strong> {error}
              </span>
            </div>
            <button
              type="button"
              onClick={() => startScan()}
              className="px-3 py-1 rounded-lg bg-white border border-red-200 text-red-700 font-medium hover:bg-red-100 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* A. Storage Summary (4 cards) */}
        <StorageSummary
          currentFreeBytes={summaryMetrics.currentFreeBytes}
          totalDiskBytes={summaryMetrics.totalDiskBytes}
          scannedBytes={summaryMetrics.scannedBytes}
          freeAfterCleanupBytes={summaryMetrics.freeAfterCleanupBytes}
          recoverableSelectedBytes={summaryMetrics.recoverableSelectedBytes}
          safeToRemoveBytes={summaryMetrics.safeToRemoveBytes}
          safeCount={summaryMetrics.safeCount}
          needsReviewBytes={summaryMetrics.needsReviewBytes}
          reviewCount={summaryMetrics.reviewCount}
          notScannedBytes={summaryMetrics.notScannedBytes}
          excludedCount={summaryMetrics.excludedCount}
          permissionErrorsCount={summaryMetrics.permissionErrorsCount}
          onSelectSafeItems={selectAllSafe}
        />

        {/* Main 2-Column Workspace: B. Storage Explorer (67%) + C. Recommendations Panel (33%) */}
        {scanResult && activeNode ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Storage Explorer (~67% = 8 of 12 cols) */}
            <div className="lg:col-span-8">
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
            </div>

            {/* Right: Recommendations Panel (~33% = 4 of 12 cols) */}
            <div className="lg:col-span-4">
              <RecommendationPanel
                safeRecommendations={safeRecommendations}
                reviewRecommendations={reviewRecommendations}
                selectedIds={selectedIds}
                deduplicatedSelectedBytes={selectionStats.deduplicatedBytes}
                rawSelectedBytes={selectionStats.rawTotalBytes}
                categoryFilter={categoryFilter}
                homeDir={scanResult.homeDir}
                onToggleRecommendation={toggleRecommendation}
                onSelectAllSafe={selectAllSafe}
                onClearSelection={clearSelection}
                onGenerateScript={() => generateScript(scriptOs)}
                onLocateInExplorer={(targetPath) =>
                  navigateToPath(targetPath, targetPath)
                }
              />
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-xl p-16 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-slate-400 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">
              djanitor is indexing local storage...
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Calculating directory sizes and identifying safe cleanup candidates.
            </p>
          </div>
        )}
      </main>

      {/* Cleanup Script Preview & Export Modal */}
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
};
