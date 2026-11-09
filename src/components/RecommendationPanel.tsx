import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  FileCode2,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { Recommendation, StorageCategory } from '../types';
import { formatBytes } from '../utils/format';
import { RecommendationItem } from './RecommendationItem';

interface RecommendationPanelProps {
  safeRecommendations: Recommendation[];
  reviewRecommendations: Recommendation[];
  selectedIds: Set<string>;
  deduplicatedSelectedBytes: number;
  rawSelectedBytes: number;
  categoryFilter: StorageCategory | 'all';
  homeDir: string;
  onToggleRecommendation: (id: string) => void;
  onSelectAllSafe: () => void;
  onClearSelection: () => void;
  onGenerateScript: () => void;
  onLocateInExplorer: (path: string) => void;
}

export const RecommendationPanel: React.FC<RecommendationPanelProps> = ({
  safeRecommendations,
  reviewRecommendations,
  selectedIds,
  deduplicatedSelectedBytes,
  rawSelectedBytes,
  categoryFilter,
  homeDir,
  onToggleRecommendation,
  onSelectAllSafe,
  onClearSelection,
  onGenerateScript,
  onLocateInExplorer,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filterList = (list: Recommendation[]) => {
    return list.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q)
      );
    });
  };

  const filteredSafe = useMemo(
    () => filterList(safeRecommendations),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [safeRecommendations, categoryFilter, searchQuery]
  );

  const filteredReview = useMemo(
    () => filterList(reviewRecommendations),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reviewRecommendations, categoryFilter, searchQuery]
  );

  const safeTotalBytes = useMemo(
    () => filteredSafe.reduce((s, r) => s + r.estimatedRecoverable, 0),
    [filteredSafe]
  );

  const reviewTotalBytes = useMemo(
    () => filteredReview.reduce((s, r) => s + r.estimatedRecoverable, 0),
    [filteredReview]
  );

  const allSafeSelected =
    safeRecommendations.length > 0 &&
    safeRecommendations.every((r) => selectedIds.has(r.id));

  const selectedCount = selectedIds.size;

  return (
    <aside
      aria-label="Cleanup recommendations"
      className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col h-full max-h-[760px] overflow-hidden transition-colors"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cleanup Recommendations
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredSafe.length + filteredReview.length} found
          </span>
        </div>

        {/* Search input */}
        <div className="mt-2.5 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter caches, SDKs, node_modules..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 transition-colors"
          />
        </div>
      </div>

      {/* Scrollable Recommendations List */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {filteredSafe.length === 0 && filteredReview.length === 0 ? (
          <div className="py-12 px-4 text-center text-slate-400">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              No matching cleanup recommendations
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {searchQuery || categoryFilter !== 'all'
                ? 'Try clearing your search or category filter.'
                : 'No known package caches or build artifacts were detected in this path.'}
            </p>
          </div>
        ) : (
          <>
            {/* Group 1: SAFE TO REMOVE */}
            <div>
              <div className="flex items-center justify-between mb-2 px-0.5">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-[11px] font-bold tracking-wider uppercase text-emerald-800 dark:text-emerald-300">
                    Safe to remove
                  </h3>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    ({filteredSafe.length})
                  </span>
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatBytes(safeTotalBytes)}
                </span>
              </div>

              {filteredSafe.length === 0 ? (
                <div className="text-xs text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-3 text-center">
                  No safe-to-remove caches in current filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredSafe.map((item) => (
                    <RecommendationItem
                      key={item.id}
                      item={item}
                      homeDir={homeDir}
                      isSelected={selectedIds.has(item.id)}
                      onToggle={onToggleRecommendation}
                      onLocateInExplorer={onLocateInExplorer}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Group 2: REVIEW FIRST */}
            <div>
              <div className="flex items-center justify-between mb-2 px-0.5">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <h3 className="text-[11px] font-bold tracking-wider uppercase text-amber-800 dark:text-amber-300">
                    Review first
                  </h3>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    ({filteredReview.length})
                  </span>
                </div>
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatBytes(reviewTotalBytes)}
                </span>
              </div>

              {filteredReview.length === 0 ? (
                <div className="text-xs text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-3 text-center">
                  No review-first items in current filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredReview.map((item) => (
                    <RecommendationItem
                      key={item.id}
                      item={item}
                      homeDir={homeDir}
                      isSelected={selectedIds.has(item.id)}
                      onToggle={onToggleRecommendation}
                      onLocateInExplorer={onLocateInExplorer}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bottom Action Area (Section 3D) */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Selected for cleanup ({selectedCount}{' '}
              {selectedCount === 1 ? 'item' : 'items'})
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {formatBytes(deduplicatedSelectedBytes)}
              </span>
              {rawSelectedBytes > deduplicatedSelectedBytes && (
                <span
                  title="Adjusted to avoid double-counting nested directories"
                  className="text-[10px] text-slate-500 dark:text-slate-400"
                >
                  (deduplicated)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSelectAllSafe}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {allSafeSelected ? 'Deselect safe' : 'Select safe items'}
            </button>
            {selectedCount > 0 && (
              <button
                type="button"
                onClick={onClearSelection}
                title="Clear all selections"
                className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={onGenerateScript}
          className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          <FileCode2 className="w-4 h-4" />
          Generate cleanup script
          {selectedCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-white/15 text-[11px] tabular-nums">
              {formatBytes(deduplicatedSelectedBytes)}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
};
