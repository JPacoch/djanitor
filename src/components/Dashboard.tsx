import {
  AlertCircle,
  Database,
  FolderSearch,
  HardDrive,
  Loader2,
  RefreshCw,
  Square,
  Terminal,
} from 'lucide-react';
import React from 'react';
import { useDiskAnalyser } from '../hooks/useDiskAnalyser';
import { formatBytes, formatNumber } from '../utils/format';
import { CleanupScriptModal } from './CleanupScriptModal';
import { FileExplorer } from './FileExplorer';
import { RecommendationPanel } from './RecommendationPanel';
import { StorageSummary } from './StorageSummary';

export const Dashboard: React.FC = () => {
  const {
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
    scriptDryRun,
    setScriptDryRun,
    generateScript,
  } = useDiskAnalyser();

  const osLabel =
    scanResult?.os === 'darwin'
      ? 'macOS'
      : scanResult?.os === 'win32'
      ? 'Windows'
      : 'Linux';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Application Header */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-20">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Title */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-2xs">
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-slate-900 tracking-tight">
                  djanitor
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                  <Terminal className="w-2.5 h-2.5" />
                  {osLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Local filesystem storage treemap, rule-based cache detection &amp; safe cleanup script generator
              </p>
            </div>
          </div>

          {/* Controls: Mode Switch, Root Path Input, Scan / Cancel Button */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Real vs Demo Mode Switch */}
            <div
              role="group"
              aria-label="Data source mode"
              className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 text-xs"
            >
              <button
                type="button"
                onClick={() => handleModeSwitch('real')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  scanMode === 'real'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FolderSearch className="w-3.5 h-3.5 text-emerald-600" />
                Live Filesystem
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('demo')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  scanMode === 'demo'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Database className="w-3.5 h-3.5 text-blue-600" />
                Workstation Demo
              </button>
            </div>

            {/* Target Directory Selector & Input (when in Real mode) */}
            {scanMode === 'real' && (
              <div className="flex items-center gap-1.5">
                {presets.length > 0 && (
                  <select
                    aria-label="Quick directory presets"
                    value={
                      presets.some((p) => p.path === scanRootInput)
                        ? scanRootInput
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        setScanRootInput(e.target.value);
                        startScan({ rootPath: e.target.value, mode: 'real' });
                      }
                    }}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-slate-400"
                  >
                    <option value="" disabled>
                      Presets...
                    </option>
                    {presets.map((p) => (
                      <option key={p.path} value={p.path}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="text"
                  value={scanRootInput}
                  onChange={(e) => setScanRootInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isScanning) {
                      startScan({ rootPath: scanRootInput, mode: 'real' });
                    }
                  }}
                  placeholder="/home/user"
                  aria-label="Directory path to scan"
                  className="w-44 sm:w-60 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>
            )}

            {/* Scan / Cancel Action */}
            {isScanning ? (
              <button
                type="button"
                onClick={cancelScan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Cancel Scan
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  startScan({ rootPath: scanRootInput, mode: scanMode })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white shadow-2xs transition-colors cursor-pointer"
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
                <span className="font-medium">Scanning filesystem...</span>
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
                onGenerateScript={() => generateScript(scriptOs, scriptDryRun)}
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
              Analysing local filesystem storage...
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
        dryRun={scriptDryRun}
        onChangeOptions={(newOs, newDryRun) => {
          setScriptOs(newOs);
          setScriptDryRun(newDryRun);
          generateScript(newOs, newDryRun);
        }}
      />
    </div>
  );
};
