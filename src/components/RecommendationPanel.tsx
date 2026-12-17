import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileCode2,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Recommendation, StorageCategory } from '../types';
import { CATEGORY_META, formatBytes } from '../utils/format';
import { RecommendationItem } from './RecommendationItem';

interface RecommendationPanelProps {
  recommendations: Recommendation[];
  allSafeSelected: boolean;
  selectedIds: Set<string>;
  deduplicatedSelectedBytes: number;
  rawSelectedBytes: number;
  categoryFilter: StorageCategory | 'all';
  homeDir: string;
  onToggleRecommendation: (id: string) => void;
  onToggleCategory: (ids: string[]) => void;
  onSelectAllSafe: () => void;
  onClearSelection: () => void;
  onGenerateScript: () => void;
  onLocateInExplorer: (path: string) => void;
}

interface CategoryGroup {
  category: StorageCategory;
  label: string;
  dotColor: string;
  items: Recommendation[];
  totalBytes: number;
  safeCount: number;
  reviewCount: number;
  selectedCount: number;
}

function CategoryCheckbox({
  checked,
  indeterminate,
  label,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  label: string;
  onChange: () => void;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={`Toggle all items in ${label}`}
      className="w-4 h-4 rounded border-[var(--border-strong)] cursor-pointer shrink-0 accent-emerald-600"
    />
  );
}

export function RecommendationPanel({
  recommendations,
  allSafeSelected,
  selectedIds,
  deduplicatedSelectedBytes,
  rawSelectedBytes,
  categoryFilter,
  homeDir,
  onToggleRecommendation,
  onToggleCategory,
  onSelectAllSafe,
  onClearSelection,
  onGenerateScript,
  onLocateInExplorer,
}: RecommendationPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<StorageCategory>>(
    () => new Set()
  );

  const filteredItems = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    return recommendations.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!trimmed) return true;
      return (
        item.title.toLowerCase().includes(trimmed) ||
        item.path.toLowerCase().includes(trimmed) ||
        item.reason.toLowerCase().includes(trimmed) ||
        (CATEGORY_META[item.category]?.label.toLowerCase().includes(trimmed) ?? false)
      );
    });
  }, [recommendations, categoryFilter, searchQuery]);

  const groups = useMemo<CategoryGroup[]>(() => {
    const byCat = new Map<StorageCategory, Recommendation[]>();
    for (const item of filteredItems) {
      const list = byCat.get(item.category);
      if (list) list.push(item);
      else byCat.set(item.category, [item]);
    }

    const result: CategoryGroup[] = [];
    for (const [category, items] of byCat) {
      const meta = CATEGORY_META[category] || CATEGORY_META.system_apps;
      const sorted = [...items].sort((a, b) => b.estimatedRecoverable - a.estimatedRecoverable);
      let totalBytes = 0;
      let safeCount = 0;
      let reviewCount = 0;
      let selectedCount = 0;
      for (const item of sorted) {
        totalBytes += item.estimatedRecoverable;
        if (item.safetyLevel === 'safe') safeCount++;
        else reviewCount++;
        if (selectedIds.has(item.id)) selectedCount++;
      }
      result.push({
        category,
        label: meta.label,
        dotColor: meta.dotColor,
        items: sorted,
        totalBytes,
        safeCount,
        reviewCount,
        selectedCount,
      });
    }

    result.sort((a, b) => b.totalBytes - a.totalBytes);
    return result;
  }, [filteredItems, selectedIds]);

  const isSearching = searchQuery.trim().length > 0;
  const allExpanded =
    groups.length > 0 && groups.every((g) => expandedCategories.has(g.category));

  const toggleExpandCategory = (category: StorageCategory) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedCategories(new Set());
    } else {
      setExpandedCategories(new Set(groups.map((g) => g.category)));
    }
  };

  const selectedCount = selectedIds.size;
  const totalFound = filteredItems.length;

  return (
    <aside
      aria-label="Cleanup recommendations"
      className="surface-card rounded-2xl flex flex-col lg:max-h-[760px] overflow-hidden"
    >
      <div className="p-4 border-b border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Cleanup</h2>
            <span className="text-xs text-[var(--text-tertiary)] tabular-nums">
              {totalFound} {totalFound === 1 ? 'item' : 'items'}
            </span>
          </div>

          {groups.length > 0 && !isSearching && (
            <button
              type="button"
              onClick={toggleExpandAll}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer shrink-0"
            >
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </button>
          )}
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-tertiary)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Filter cleanup recommendations"
            placeholder="Filter caches, node_modules, SDKs…"
            className="w-full ps-8 pe-3 py-1.5 text-base sm:text-xs bg-[var(--bg-subtle)] border border-transparent focus:border-[var(--border-strong)] focus:bg-[var(--bg-surface)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-colors duration-150"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-2">
        {groups.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <CheckCircle2
              className="w-6 h-6 mx-auto mb-2 text-[var(--text-tertiary)]"
              strokeWidth={1.75}
            />
            <p className="text-xs font-medium text-[var(--text-primary)]">
              No matching cleanup items
            </p>
            <p className="text-xs text-[var(--text-tertiary)] mt-1">
              {searchQuery || categoryFilter !== 'all'
                ? 'Clear the filter or search query to see all items.'
                : 'No caches or build folders were found in this path.'}
            </p>
          </div>
        ) : (
          groups.map((group) => {
            const isExpanded = isSearching || expandedCategories.has(group.category);
            const allChecked =
              group.items.length > 0 && group.selectedCount === group.items.length;
            const indeterminate =
              group.selectedCount > 0 && group.selectedCount < group.items.length;

            const statusParts: string[] = [];
            if (group.safeCount > 0) statusParts.push(`${group.safeCount} safe`);
            if (group.reviewCount > 0) statusParts.push(`${group.reviewCount} review`);

            return (
              <section
                key={group.category}
                aria-label={group.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/35 overflow-hidden"
              >
                <div className="px-3 py-2.5 flex items-center gap-2.5">
                  <CategoryCheckbox
                    checked={allChecked}
                    indeterminate={indeterminate}
                    label={group.label}
                    onChange={() => onToggleCategory(group.items.map((i) => i.id))}
                  />

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpandCategory(group.category)}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 text-start cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${group.dotColor}`}
                        />
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {group.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-tertiary)] tabular-nums mt-0.5 flex items-center gap-1.5">
                        <span>{statusParts.join(' | ')}</span>
                        {group.selectedCount > 0 && (
                          <>
                            <span aria-hidden="true">|</span>
                            <span className="text-[var(--safe-text)] font-medium">
                              {group.selectedCount}/{group.items.length} selected
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatBytes(group.totalBytes)}
                      </span>
                      {isExpanded ? (
                        <ChevronDown
                          className="w-4 h-4 text-[var(--text-tertiary)]"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <ChevronRight
                          className="w-4 h-4 text-[var(--text-tertiary)]"
                          strokeWidth={1.75}
                        />
                      )}
                    </div>
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-2.5 pb-2.5 pt-1.5 border-t border-[var(--border-subtle)] space-y-2 bg-[var(--bg-surface)]/60">
                    {group.items.map((item) => (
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
              </section>
            );
          })
        )}
      </div>

      <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--text-tertiary)]">
              {selectedCount} {selectedCount === 1 ? 'item' : 'items'} selected
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-semibold text-[var(--text-primary)] tabular-nums tracking-tight">
                {formatBytes(deduplicatedSelectedBytes)}
              </span>
              {rawSelectedBytes > deduplicatedSelectedBytes && (
                <span
                  title="Overlapping nested folders are only counted once"
                  className="text-[11px] text-[var(--text-tertiary)]"
                >
                  deduplicated
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onSelectAllSafe}
              className="btn-press px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {allSafeSelected ? 'Deselect safe' : 'Select safe'}
            </button>
            {selectedCount > 0 && (
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Clear selection"
                title="Clear selection"
                className="btn-press inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={onGenerateScript}
          className="btn-press w-full py-2.5 ps-3.5 pe-4 rounded-xl bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] disabled:opacity-35 text-[var(--accent-fg)] font-medium text-xs flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          <FileCode2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Review cleanup script</span>
          {selectedCount > 0 && (
            <span className="opacity-70 tabular-nums">
              | {formatBytes(deduplicatedSelectedBytes)}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
