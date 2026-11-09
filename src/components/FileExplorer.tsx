import {
  ArrowUp,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Layers,
  Lock,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import React, { useState } from 'react';
import type { BreadcrumbItem } from '../features/filesystem/navigation';
import type { TreemapColorMode } from '../hooks/useDiskAnalyser';
import type { FileTreeNode, StorageCategory } from '../types';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  formatBytes,
  formatNumber,
  formatRelativeAge,
  shortenHomePath,
} from '../utils/format';
import { StorageTreemap } from './StorageTreemap';

interface FileExplorerProps {
  activeNode: FileTreeNode;
  breadcrumbs: BreadcrumbItem[];
  homeDir: string;
  isDark?: boolean;
  colorMode: TreemapColorMode;
  onColorModeChange: (mode: TreemapColorMode) => void;
  categoryFilter: StorageCategory | 'all';
  onCategoryFilterChange: (cat: StorageCategory | 'all') => void;
  selectedRecommendationIds: Set<string>;
  highlightedPath: string | null;
  onNavigateToPath: (path: string) => void;
  onNavigateUp: () => void;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  activeNode,
  breadcrumbs,
  homeDir,
  isDark = false,
  colorMode,
  onColorModeChange,
  categoryFilter,
  onCategoryFilterChange,
  selectedRecommendationIds,
  highlightedPath,
  onNavigateToPath,
  onNavigateUp,
}) => {
  const [showListTable, setShowListTable] = useState<boolean>(true);
  const canGoUp = breadcrumbs.length > 1;
  const children = activeNode.children || [];

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col overflow-hidden transition-colors">
      {/* Top Bar: Breadcrumbs & View Switch */}
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/40 dark:bg-slate-900/50">
        {/* Breadcrumb navigation */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onNavigateUp}
            disabled={!canGoUp}
            title="Navigate to parent directory"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>

          <nav
            aria-label="Directory breadcrumbs"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 text-xs"
          >
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              const displayLabel =
                index === 0 && crumb.path === homeDir ? `~ (${crumb.name})` : crumb.name;
              return (
                <React.Fragment key={crumb.path}>
                  {index > 0 && (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateToPath(crumb.path)}
                    className={`px-2 py-1 rounded-md transition-colors truncate max-w-[180px] cursor-pointer ${
                      isLast
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {displayLabel}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Category / Cleanup view switch */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Treemap color mode"
            className="inline-flex items-center bg-slate-100 dark:bg-slate-800/90 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700 text-xs"
          >
            <button
              type="button"
              onClick={() => onColorModeChange('category')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                colorMode === 'category'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Category view
            </button>
            <button
              type="button"
              onClick={() => onColorModeChange('cleanup')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                colorMode === 'cleanup'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Cleanup view
            </button>
          </div>
        </div>
      </div>

      {/* Directory Header Info + Category Filter Pills */}
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {activeNode.name}
            </h2>
            <span className="text-xs text-slate-400 dark:text-slate-500 font-mono truncate hidden sm:inline">
              {shortenHomePath(activeNode.path, homeDir)}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
            <span>
              <strong className="font-semibold text-slate-900 dark:text-white tabular-nums text-sm">
                {formatBytes(activeNode.size)}
              </strong>{' '}
              total
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="tabular-nums">
              {formatNumber(activeNode.itemCount)} items
            </span>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onCategoryFilterChange('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors shrink-0 cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            All categories
          </button>

          {ALL_CATEGORIES.map((catId) => {
            const meta = CATEGORY_META[catId];
            const isActive = categoryFilter === catId;
            return (
              <button
                key={catId}
                type="button"
                onClick={() =>
                  onCategoryFilterChange(isActive ? 'all' : catId)
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${meta.dotColor}`}
                />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Treemap */}
      <div className="p-4">
        <StorageTreemap
          node={activeNode}
          homeDir={homeDir}
          isDark={isDark}
          colorMode={colorMode}
          selectedRecommendationIds={selectedRecommendationIds}
          highlightedPath={highlightedPath}
          onSelectDirectory={onNavigateToPath}
        />

        {/* Legend bar below treemap */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          {colorMode === 'category' ? (
            <div className="flex flex-wrap items-center gap-3">
              {ALL_CATEGORIES.map((catId) => {
                const meta = CATEGORY_META[catId];
                return (
                  <span key={catId} className="inline-flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-xs ${meta.dotColor}`} />
                    {meta.shortLabel}
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 border border-emerald-600" />
                Safe to remove
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-300 border border-amber-600" />
                Review first
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-700 border border-slate-400 dark:border-slate-500" />
                Standard / Keep
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowListTable((v) => !v)}
            className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium underline underline-offset-2 cursor-pointer"
          >
            {showListTable ? 'Hide directory list' : `Show directory list (${children.length})`}
          </button>
        </div>
      </div>

      {/* Compact Directory Contents Table for small items & fast keyboard/mouse inspection */}
      {showListTable && children.length > 0 && (
        <div className="border-t border-slate-100 dark:border-slate-800 max-h-56 overflow-y-auto relative">
          <table className="w-full text-left border-separate border-spacing-0 text-xs">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-tight">
              <tr>
                <th className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-2 pl-4 pr-2 font-semibold">
                  Name
                </th>
                <th className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-2 px-2 font-semibold">
                  Category
                </th>
                <th className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-2 px-2 font-semibold text-right">
                  Items
                </th>
                <th className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-2 px-2 font-semibold text-right">
                  Modified
                </th>
                <th className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-2 pl-2 pr-4 font-semibold text-right">
                  Size
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {children.slice(0, 25).map((child) => {
                const isDir = child.type === 'directory';
                const pct =
                  activeNode.size > 0
                    ? Math.min(100, (child.size / activeNode.size) * 100)
                    : 0;
                const catMeta =
                  CATEGORY_META[child.category] || CATEGORY_META.system_apps;

                return (
                  <tr
                    key={child.id}
                    onClick={() => {
                      if (isDir && !child.permissionDenied) {
                        onNavigateToPath(child.path);
                      }
                    }}
                    className={`transition-colors ${
                      isDir && !child.permissionDenied
                        ? 'hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer'
                        : 'opacity-80'
                    }`}
                  >
                    <td className="py-2 pl-4 pr-2 font-medium text-slate-800 dark:text-slate-200 max-w-[220px]">
                      <div className="flex items-center gap-2 truncate">
                        {child.permissionDenied ? (
                          <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        ) : isDir ? (
                          <Folder className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                        ) : child.type === 'aggregated' ? (
                          <Layers className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                        )}
                        <span className="truncate">{child.name}</span>
                        {child.safetyLevel && (
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-medium shrink-0 ${
                              child.safetyLevel === 'safe'
                                ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {child.safetyLevel === 'safe' ? 'Safe' : 'Review'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${catMeta.badgeBg} ${catMeta.badgeText}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${catMeta.dotColor}`} />
                        {catMeta.shortLabel}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatNumber(child.itemCount)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-400 dark:text-slate-500 tabular-nums">
                      {child.lastModified ? formatRelativeAge(child.lastModified) : '—'}
                    </td>
                    <td className="py-2 pl-2 pr-4 text-right font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-12 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden hidden sm:block">
                          <div
                            style={{ width: `${Math.max(4, pct)}%` }}
                            className={`h-full rounded-full ${catMeta.dotColor}`}
                          />
                        </div>
                        <span>{formatBytes(child.size)}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
