import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy';
import { Check, FileText, Folder, Layers } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TreemapColorMode } from '../hooks/useDiskAnalyser';
import type { FileTreeNode } from '../types';
import { CATEGORY_META, formatBytes, formatNumber, shortenHomePath } from '../utils/format';

interface StorageTreemapProps {
  node: FileTreeNode;
  homeDir: string;
  colorMode: TreemapColorMode;
  selectedRecommendationIds: Set<string>;
  highlightedPath: string | null;
  onSelectDirectory: (path: string) => void;
}

interface ComputedTile {
  id: string;
  data: FileTreeNode;
  x0: number;
  y0: number;
  width: number;
  height: number;
  percentOfParent: number;
  subTiles: {
    id: string;
    data: FileTreeNode;
    x0: number;
    y0: number;
    width: number;
    height: number;
  }[];
}

function tileColors(
  item: FileTreeNode,
  colorMode: TreemapColorMode,
  isSelected: boolean,
  isHighlighted: boolean
) {
  if (colorMode === 'cleanup') {
    if (item.safetyLevel === 'safe') {
      return {
        bg: isSelected ? 'var(--tile-safe-selected-bg)' : 'var(--tile-safe-bg)',
        border: isHighlighted
          ? 'var(--focus-ring)'
          : isSelected
          ? 'var(--tile-safe-selected-border)'
          : 'var(--tile-safe-border)',
        text: 'var(--tile-safe-text)',
        subtext: 'var(--tile-safe-sub)',
      };
    }
    if (item.safetyLevel === 'review') {
      return {
        bg: isSelected ? 'var(--tile-review-selected-bg)' : 'var(--tile-review-bg)',
        border: isHighlighted
          ? 'var(--focus-ring)'
          : isSelected
          ? 'var(--tile-review-selected-border)'
          : 'var(--tile-review-border)',
        text: 'var(--tile-review-text)',
        subtext: 'var(--tile-review-sub)',
      };
    }
    return {
      bg: 'var(--tile-system-bg)',
      border: isHighlighted ? 'var(--focus-ring)' : 'var(--tile-system-border)',
      text: 'var(--tile-system-text)',
      subtext: 'var(--tile-system-sub)',
    };
  }

  const key = (CATEGORY_META[item.category] || CATEGORY_META.system_apps).tokenKey;
  return {
    bg: `var(--tile-${key}-bg)`,
    border: isHighlighted
      ? 'var(--focus-ring)'
      : isSelected
      ? 'var(--safe-solid)'
      : `var(--tile-${key}-border)`,
    text: `var(--tile-${key}-text)`,
    subtext: `var(--tile-${key}-sub)`,
  };
}

export function StorageTreemap({
  node,
  homeDir,
  colorMode,
  selectedRecommendationIds,
  highlightedPath,
  onSelectDirectory,
}: StorageTreemapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 820, height: 440 });
  const [hoveredTile, setHoveredTile] = useState<{
    node: FileTreeNode;
    percent: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setDimensions({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const tiles = useMemo<ComputedTile[]>(() => {
    const children = (node.children || []).filter((c) => c.size > 0);
    if (children.length === 0 || dimensions.width <= 0 || dimensions.height <= 0) {
      return [];
    }

    const shallowRoot: FileTreeNode = {
      ...node,
      children: children.map((c) => ({ ...c, children: undefined })),
    };

    const rootHierarchy = hierarchy<FileTreeNode>(shallowRoot)
      .sum((d) => (d.id === node.id ? 0 : Math.max(d.size, 1)))
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    const layout = treemap<FileTreeNode>()
      .tile(treemapSquarify.ratio(1.2))
      .size([dimensions.width, dimensions.height])
      .paddingOuter(6)
      .paddingInner(5)
      .round(true);

    const laidOut = layout(rootHierarchy);
    const parentTotal = Math.max(
      node.size,
      children.reduce((s, c) => s + c.size, 0),
      1
    );

    return laidOut
      .leaves()
      .map((leaf) => {
        const originalChild = children.find((c) => c.id === leaf.data.id) || leaf.data;
        const w = Math.max(0, leaf.x1 - leaf.x0);
        const h = Math.max(0, leaf.y1 - leaf.y0);
        const percentOfParent = (originalChild.size / parentTotal) * 100;

        const subTiles: ComputedTile['subTiles'] = [];
        const headerOffset = 28;
        const innerPad = 5;
        const innerW = w - innerPad * 2;
        const innerH = h - headerOffset - innerPad;

        if (
          originalChild.type === 'directory' &&
          originalChild.children &&
          originalChild.children.length > 0 &&
          innerW > 116 &&
          innerH > 48
        ) {
          const validGrandChildren = originalChild.children
            .filter((gc) => gc.size > 0)
            .slice(0, 8);

          if (validGrandChildren.length > 0) {
            const subHierarchy = hierarchy<FileTreeNode>({
              ...originalChild,
              children: validGrandChildren.map((gc) => ({ ...gc, children: undefined })),
            })
              .sum((d) => (d.id === originalChild.id ? 0 : Math.max(d.size, 1)))
              .sort((a, b) => (b.value || 0) - (a.value || 0));

            const subLaidOut = treemap<FileTreeNode>()
              .tile(treemapSquarify.ratio(1.2))
              .size([innerW, innerH])
              .paddingInner(4)
              .round(true)(subHierarchy);

            for (const subLeaf of subLaidOut.leaves()) {
              const sw = Math.max(0, subLeaf.x1 - subLeaf.x0);
              const sh = Math.max(0, subLeaf.y1 - subLeaf.y0);
              if (sw >= 24 && sh >= 20) {
                const origGc =
                  validGrandChildren.find((g) => g.id === subLeaf.data.id) || subLeaf.data;
                subTiles.push({
                  id: origGc.id,
                  data: origGc,
                  x0: innerPad + subLeaf.x0,
                  y0: headerOffset + subLeaf.y0,
                  width: sw,
                  height: sh,
                });
              }
            }
          }
        }

        return {
          id: originalChild.id,
          data: originalChild,
          x0: leaf.x0,
          y0: leaf.y0,
          width: w,
          height: h,
          percentOfParent,
          subTiles,
        };
      })
      .filter((t) => t.width >= 6 && t.height >= 6);
  }, [node, dimensions]);

  if (tiles.length === 0) {
    return (
      <div
        ref={containerRef}
        className="w-full h-[440px] rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/50 flex flex-col items-center justify-center p-6 text-center"
      >
        <Folder className="w-6 h-6 mb-2 text-[var(--text-tertiary)]" strokeWidth={1.75} />
        <p className="text-sm font-medium text-[var(--text-primary)]">
          No matching items in this folder
        </p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Clear the category filter or move up to the parent folder.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[440px] rounded-xl bg-[var(--bg-subtle)]/80 overflow-hidden select-none"
      onMouseLeave={() => setHoveredTile(null)}
    >
      {tiles.map((tile) => {
        const item = tile.data;
        const isClickable = item.type === 'directory' && !item.permissionDenied;
        const isSelected = Boolean(
          item.recommendationId && selectedRecommendationIds.has(item.recommendationId)
        );
        const isHighlighted = Boolean(
          highlightedPath &&
            (item.path === highlightedPath || highlightedPath.startsWith(item.path + '/'))
        );

        const colors = tileColors(item, colorMode, isSelected, isHighlighted);
        const showTitle = tile.width >= 54 && tile.height >= 24;
        const showSize = tile.width >= 66 && tile.height >= 42 && tile.subTiles.length === 0;
        const showInlineSize = tile.width >= 140 && tile.height >= 24;

        return (
          <div
            key={tile.id}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            aria-label={
              isClickable ? `Open ${item.name}, ${formatBytes(item.size)}` : undefined
            }
            onClick={(e) => {
              e.stopPropagation();
              if (isClickable) onSelectDirectory(item.path);
            }}
            onKeyDown={(e) => {
              if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onSelectDirectory(item.path);
              }
            }}
            onMouseMove={(e) => {
              const rect = containerRef.current?.getBoundingClientRect();
              setHoveredTile({
                node: item,
                percent: tile.percentOfParent,
                x: e.clientX - (rect?.left || 0),
                y: e.clientY - (rect?.top || 0),
              });
            }}
            style={{
              left: `${tile.x0}px`,
              top: `${tile.y0}px`,
              width: `${tile.width}px`,
              height: `${tile.height}px`,
              backgroundColor: colors.bg,
              borderColor: colors.border,
              color: colors.text,
            }}
            className={`absolute rounded-[10px] border transition-[filter,border-color] duration-150 ease-out overflow-hidden ${
              isClickable ? 'cursor-pointer hover:brightness-[0.97] dark:hover:brightness-110' : ''
            } ${isHighlighted ? 'ring-2 ring-[var(--focus-ring)] z-10' : ''}`}
          >
            {showTitle && (
              <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {item.type === 'directory' ? (
                    <Folder className="w-3 h-3 shrink-0 opacity-70" strokeWidth={1.75} />
                  ) : item.type === 'aggregated' ? (
                    <Layers className="w-3 h-3 shrink-0 opacity-60" strokeWidth={1.75} />
                  ) : (
                    <FileText className="w-3 h-3 shrink-0 opacity-60" strokeWidth={1.75} />
                  )}
                  <span className="text-[11px] font-medium truncate leading-tight">
                    {item.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isSelected && (
                    <span
                      title="Selected for cleanup"
                      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[var(--safe-solid)] text-white"
                    >
                      <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                    </span>
                  )}
                  {showInlineSize && (
                    <span
                      style={{ color: colors.subtext }}
                      className="text-[11px] font-medium tabular-nums"
                    >
                      {formatBytes(item.size)}
                    </span>
                  )}
                </div>
              </div>
            )}

            {showSize && !showInlineSize && (
              <div className="px-2.5 pb-1.5 flex items-baseline justify-between gap-1">
                <span
                  style={{ color: colors.subtext }}
                  className="text-[11px] font-medium tabular-nums"
                >
                  {formatBytes(item.size)}
                </span>
                {tile.width >= 96 && (
                  <span className="text-[10px] opacity-65 tabular-nums">
                    {tile.percentOfParent.toFixed(1)}%
                  </span>
                )}
              </div>
            )}

            {showSize && showInlineSize && tile.height >= 56 && (
              <div className="px-2.5 pb-1.5 flex items-center justify-between text-[11px] opacity-70">
                <span className="truncate">{CATEGORY_META[item.category]?.shortLabel}</span>
                <span className="tabular-nums">{tile.percentOfParent.toFixed(1)}%</span>
              </div>
            )}

            {tile.subTiles.map((sub) => {
              const subClickable = sub.data.type === 'directory' || isClickable;
              const subSelected = Boolean(
                sub.data.recommendationId &&
                  selectedRecommendationIds.has(sub.data.recommendationId)
              );
              const subHighlighted = Boolean(
                highlightedPath && sub.data.path === highlightedPath
              );
              const subColors = tileColors(sub.data, colorMode, subSelected, subHighlighted);
              const canShowSubLabel = sub.width >= 50 && sub.height >= 20;
              const canShowSubSize = sub.width >= 62 && sub.height >= 36;

              const openSub = () => {
                if (sub.data.type === 'directory') {
                  onSelectDirectory(sub.data.path);
                } else if (isClickable) {
                  onSelectDirectory(item.path);
                }
              };

              return (
                <div
                  key={sub.id}
                  role={subClickable ? 'button' : undefined}
                  tabIndex={subClickable ? 0 : undefined}
                  aria-label={
                    subClickable
                      ? `Open ${sub.data.name}, ${formatBytes(sub.data.size)}`
                      : undefined
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    if (subClickable) openSub();
                  }}
                  onKeyDown={(e) => {
                    if (subClickable && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      e.stopPropagation();
                      openSub();
                    }
                  }}
                  onMouseMove={(e) => {
                    e.stopPropagation();
                    const rect = containerRef.current?.getBoundingClientRect();
                    setHoveredTile({
                      node: sub.data,
                      percent: (sub.data.size / Math.max(node.size, 1)) * 100,
                      x: e.clientX - (rect?.left || 0),
                      y: e.clientY - (rect?.top || 0),
                    });
                  }}
                  style={{
                    left: `${sub.x0}px`,
                    top: `${sub.y0}px`,
                    width: `${sub.width}px`,
                    height: `${sub.height}px`,
                    backgroundColor: subColors.bg,
                    borderColor: subColors.border,
                    color: subColors.text,
                  }}
                  className={`absolute rounded-[5px] border transition-[filter] duration-150 ease-out hover:brightness-95 dark:hover:brightness-110 overflow-hidden px-1.5 py-1 flex flex-col justify-between ${
                    subHighlighted ? 'ring-2 ring-[var(--focus-ring)] z-10' : ''
                  }`}
                >
                  {canShowSubLabel && (
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-[10px] font-medium truncate leading-tight">
                        {sub.data.name}
                      </span>
                      {subSelected && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--safe-solid)] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2 h-2" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                  )}
                  {canShowSubSize && (
                    <span
                      style={{ color: subColors.subtext }}
                      className="text-[10px] font-medium tabular-nums leading-none"
                    >
                      {formatBytes(sub.data.size)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}

      {hoveredTile && (
        <div
          style={{
            left: `${Math.min(Math.max(12, dimensions.width - 272), Math.max(12, hoveredTile.x + 14))}px`,
            top: `${Math.min(Math.max(12, dimensions.height - 130), Math.max(12, hoveredTile.y + 14))}px`,
          }}
          className="pointer-events-none absolute z-30 w-64 rounded-xl bg-zinc-950/92 dark:bg-zinc-900/95 text-zinc-50 p-3 shadow-xl border border-white/10 text-xs backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium truncate">{hoveredTile.node.name}</span>
            <span className="font-semibold text-emerald-400 tabular-nums shrink-0">
              {formatBytes(hoveredTile.node.size)}
            </span>
          </div>

          <div className="text-[11px] text-zinc-400 truncate mt-0.5 font-mono">
            {shortenHomePath(hoveredTile.node.path, homeDir)}
          </div>

          <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-300">
            <span>{CATEGORY_META[hoveredTile.node.category]?.label}</span>
            <span className="tabular-nums">
              {hoveredTile.percent.toFixed(1)}% | {formatNumber(hoveredTile.node.itemCount)} items
            </span>
          </div>

          {hoveredTile.node.safetyLevel && (
            <div className="mt-2 flex items-center justify-between text-[11px]">
              <span
                className={
                  hoveredTile.node.safetyLevel === 'safe' ? 'text-emerald-400' : 'text-amber-400'
                }
              >
                {hoveredTile.node.safetyLevel === 'safe' ? 'Safe to remove' : 'Review first'}
              </span>
              {hoveredTile.node.type === 'directory' && (
                <span className="text-zinc-400">Click to open</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
