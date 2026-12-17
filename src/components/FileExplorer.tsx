import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Folder,
  Layers,
  Lock,
} from 'lucide-react';
import { Fragment, useState } from 'react';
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
  colorMode: TreemapColorMode;
  onColorModeChange: (mode: TreemapColorMode) => void;
  categoryFilter: StorageCategory | 'all';
  onCategoryFilterChange: (cat: StorageCategory | 'all') => void;
  selectedRecommendationIds: Set<string>;
  highlightedPath: string | null;
  onNavigateToPath: (path: string) => void;
  onNavigateUp: () => void;
  defaultShowList?: boolean;
}

export function FileExplorer({
  activeNode,
  breadcrumbs,
  homeDir,
  colorMode,
  onColorModeChange,
  categoryFilter,
  onCategoryFilterChange,
  selectedRecommendationIds,
  highlightedPath,
  onNavigateToPath,
  onNavigateUp,
  defaultShowList = true,
}: FileExplorerProps) {
  const [showListTable, setShowListTable] = useState(defaultShowList);
  const canGoUp = breadcrumbs.length > 1;
  const children = activeNode.children || [];

  return (
    <section
      aria-label="Storage explorer"
      className="surface-card rounded-2xl flex flex-col overflow-hidden"
    >
      {/* Top toolbar: breadcrumbs + view toggle */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onNavigateUp}
            disabled={!canGoUp}
            aria-label="Go to parent folder"
            title="Go to parent folder"
            className="btn-press inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35 disabled:pointer-events-none shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <nav
            aria-label="Folder path"
            className="flex items-center gap-0.5 overflow-x-auto py-0.5 text-xs min-w-0"
          >
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              const label = index === 0 && crumb.path === homeDir ? '~' : crumb.name;
              return (
                <Fragment key={crumb.path}>
                  {index > 0 && (
                    <ChevronRight
                      className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0"
                      strokeWidth={1.75}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateToPath(crumb.path)}
                    aria-current={isLast ? 'location' : undefined}
                    className={`px-2 py-1 rounded-md transition-colors duration-150 truncate max-w-[180px] cursor-pointer ${
                      isLast
                        ? 'text-[var(--text-primary)] font-semibold bg-[var(--bg-subtle)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/70'
                    }`}
                  >
                    {label}
                  </button>
                </Fragment>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-xs text-[var(--text-secondary)] tabular-nums">
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatBytes(activeNode.size)}
            </strong>{' '}
            | {formatNumber(activeNode.itemCount)} items
          </span>

          <div
            role="group"
            aria-label="Treemap coloring"
            className="inline-flex items-center bg-[var(--bg-subtle)] p-0.5 rounded-[10px] text-xs"
          >
            <button
              type="button"
              onClick={() => onColorModeChange('category')}
              aria-pressed={colorMode === 'category'}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                colorMode === 'category'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => onColorModeChange('cleanup')}
              aria-pressed={colorMode === 'cleanup'}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                colorMode === 'cleanup'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Cleanup
            </button>
          </div>
        </div>
      </div>

      {/* Category filter & color key */}
      <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-3">
        {colorMode === 'category' ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
            <button
              type="button"
              onClick={() => onCategoryFilterChange('all')}
              aria-pressed={categoryFilter === 'all'}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors duration-150 shrink-0 cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              All
            </button>

            {ALL_CATEGORIES.map((catId) => {
              const meta = CATEGORY_META[catId];
              const isActive = categoryFilter === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => onCategoryFilterChange(isActive ? 'all' : catId)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors duration-150 shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 py-1 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--safe-solid)]" />
              Safe to remove
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--review-solid)]" />
              Review first
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--text-tertiary)]/50" />
              Keep
            </span>
          </div>
        )}
      </div>

      {/* Treemap */}
      <div className="px-4 pb-3">
        <StorageTreemap
          node={activeNode}
          homeDir={homeDir}
          colorMode={colorMode}
          selectedRecommendationIds={selectedRecommendationIds}
          highlightedPath={highlightedPath}
          onSelectDirectory={onNavigateToPath}
        />

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[var(--text-tertiary)]">
          <span className="font-mono truncate">
            {shortenHomePath(activeNode.path, homeDir)}
          </span>
          <button
            type="button"
            onClick={() => setShowListTable((v) => !v)}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors duration-150 cursor-pointer shrink-0"
          >
            {showListTable ? (
              <>
                Hide list
                <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
              </>
            ) : (
              <>
                Show list ({children.length})
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Directory list */}
      {showListTable && children.length > 0 && (
        <div className="border-t border-[var(--border-subtle)] max-h-60 overflow-y-auto overscroll-contain">
          <table className="w-full text-start border-separate border-spacing-0 text-xs">
            <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] text-[11px] text-[var(--text-tertiary)]">
              <tr>
                <th className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-2 ps-4 pe-2 font-medium text-start">
                  Name
                </th>
                <th className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-2 px-2 font-medium text-start">
                  Category
                </th>
                <th className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-2 px-2 font-medium text-end hidden sm:table-cell">
                  Modified
                </th>
                <th className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-2 ps-2 pe-4 font-medium text-end">
                  Size
                </th>
              </tr>
            </thead>
            <tbody>
              {children.slice(0, 25).map((child) => {
                const isDir = child.type === 'directory';
                const canOpen = isDir && !child.permissionDenied;
                const pct =
                  activeNode.size > 0
                    ? Math.min(100, (child.size / activeNode.size) * 100)
                    : 0;
                const catMeta = CATEGORY_META[child.category] || CATEGORY_META.system_apps;

                return (
                  <tr
                    key={child.id}
                    className={`border-b border-[var(--border-subtle)] last:border-b-0 transition-colors duration-100 ${
                      canOpen ? 'hover:bg-[var(--bg-subtle)]/70' : 'opacity-75'
                    }`}
                  >
                    <td className="py-2 ps-4 pe-2 max-w-[240px]">
                      {canOpen ? (
                        <button
                          type="button"
                          onClick={() => onNavigateToPath(child.path)}
                          className="w-full flex items-center gap-2 text-start font-medium text-[var(--text-primary)] cursor-pointer min-w-0"
                        >
                          <Folder
                            className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0"
                            strokeWidth={1.75}
                          />
                          <span className="truncate">{child.name}</span>
                          {child.safetyLevel && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                                child.safetyLevel === 'safe'
                                  ? 'bg-[var(--safe-bg)] text-[var(--safe-text)]'
                                  : 'bg-[var(--review-bg)] text-[var(--review-text)]'
                              }`}
                            >
                              {child.safetyLevel === 'safe' ? 'Safe' : 'Review'}
                            </span>
                          )}
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 text-[var(--text-secondary)] min-w-0">
                          {child.permissionDenied ? (
                            <Lock
                              className="w-3.5 h-3.5 text-[var(--review-text)] shrink-0"
                              strokeWidth={1.75}
                            />
                          ) : child.type === 'aggregated' ? (
                            <Layers
                              className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <FileText
                              className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0"
                              strokeWidth={1.75}
                            />
                          )}
                          <span className="truncate">{child.name}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <span className={`w-1.5 h-1.5 rounded-full ${catMeta.dotColor}`} />
                        {catMeta.shortLabel}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-end text-[var(--text-tertiary)] tabular-nums hidden sm:table-cell">
                      {child.lastModified ? formatRelativeAge(child.lastModified) : '–'}
                    </td>
                    <td className="py-2 ps-2 pe-4 text-end font-medium text-[var(--text-primary)] tabular-nums">
                      <div className="flex items-center justify-end gap-2.5">
                        <div
                          className="w-12 h-1 bg-[var(--bg-subtle)] rounded-full overflow-hidden hidden sm:block"
                          aria-hidden="true"
                        >
                          <div
                            style={{ width: `${Math.max(4, pct)}%` }}
                            className={`h-full rounded-full ${catMeta.barColor}`}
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
    </section>
  );
}
