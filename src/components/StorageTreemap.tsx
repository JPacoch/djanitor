import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileText,
  Folder,
  Layers,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TreemapColorMode } from '../hooks/useDiskAnalyser';
import type { FileTreeNode, SafetyLevel } from '../types';
import { CATEGORY_META, formatBytes, formatNumber, shortenHomePath } from '../utils/format';

interface StorageTreemapProps {
  node: FileTreeNode;
  homeDir: string;
  isDark?: boolean;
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
  x1: number;
  y1: number;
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

export const StorageTreemap: React.FC<StorageTreemapProps> = ({
  node,
  homeDir,
  isDark = false,
  colorMode,
  selectedRecommendationIds,
  highlightedPath,
  onSelectDirectory,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 820,
    height: 460,
  });
  const [hoveredTile, setHoveredTile] = useState<{
    node: FileTreeNode;
    percent: number;
    clientX: number;
    clientY: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setDimensions({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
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
      .tile(treemapSquarify.ratio(1.18))
      .size([dimensions.width, dimensions.height])
      .paddingOuter(4)
      .paddingInner(4)
      .round(true);

    const laidOut = layout(rootHierarchy);
    const parentTotal = Math.max(
      node.size,
      children.reduce((s, c) => s + c.size, 0),
      1
    );

    const leaves = laidOut.leaves();
    return leaves
      .map((leaf) => {
        const originalChild =
          children.find((c) => c.id === leaf.data.id) || leaf.data;
        const w = Math.max(0, leaf.x1 - leaf.x0);
        const h = Math.max(0, leaf.y1 - leaf.y0);
        const percentOfParent = (originalChild.size / parentTotal) * 100;

        // Compute nested sub-tiles if this directory tile is spacious enough and has children
        const subTiles: ComputedTile['subTiles'] = [];
        const headerOffset = 28;
        const innerPad = 4;
        const innerW = w - innerPad * 2;
        const innerH = h - headerOffset - innerPad;

        if (
          originalChild.type === 'directory' &&
          originalChild.children &&
          originalChild.children.length > 0 &&
          innerW > 110 &&
          innerH > 46
        ) {
          const validGrandChildren = originalChild.children
            .filter((gc) => gc.size > 0)
            .slice(0, 8);

          if (validGrandChildren.length > 0) {
            const subHierarchy = hierarchy<FileTreeNode>({
              ...originalChild,
              children: validGrandChildren.map((gc) => ({
                ...gc,
                children: undefined,
              })),
            })
              .sum((d) => (d.id === originalChild.id ? 0 : Math.max(d.size, 1)))
              .sort((a, b) => (b.value || 0) - (a.value || 0));

            const subLayout = treemap<FileTreeNode>()
              .tile(treemapSquarify.ratio(1.2))
              .size([innerW, innerH])
              .paddingInner(3)
              .round(true);

            const subLaidOut = subLayout(subHierarchy);
            for (const subLeaf of subLaidOut.leaves()) {
              const sw = Math.max(0, subLeaf.x1 - subLeaf.x0);
              const sh = Math.max(0, subLeaf.y1 - subLeaf.y0);
              if (sw >= 22 && sh >= 18) {
                const origGc =
                  validGrandChildren.find((g) => g.id === subLeaf.data.id) ||
                  subLeaf.data;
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
          x1: leaf.x1,
          y1: leaf.y1,
          width: w,
          height: h,
          percentOfParent,
          subTiles,
        };
      })
      .filter((t) => t.width >= 6 && t.height >= 6);
  }, [node, dimensions]);

  const getTileStyle = (
    item: FileTreeNode,
    isSelected: boolean,
    isHighlighted: boolean
  ) => {
    if (colorMode === 'cleanup') {
      const safety: SafetyLevel | undefined = item.safetyLevel;
      if (safety === 'safe') {
        return isDark
          ? {
              bg: isSelected ? '#064E3B' : '#09261E',
              border: isSelected ? '#10B981' : '#047857',
              text: '#ECFDF5',
              subtext: '#34D399',
            }
          : {
              bg: isSelected ? '#D1FAE5' : '#ECFDF5',
              border: isSelected ? '#059669' : '#6EE7B7',
              text: '#064E3B',
              subtext: '#047857',
            };
      }
      if (safety === 'review') {
        return isDark
          ? {
              bg: isSelected ? '#451A03' : '#2A1B0A',
              border: isSelected ? '#F59E0B' : '#B45309',
              text: '#FFFBEB',
              subtext: '#FBBF24',
            }
          : {
              bg: isSelected ? '#FEF3C7' : '#FFFBEB',
              border: isSelected ? '#D97706' : '#FCD34D',
              text: '#78350F',
              subtext: '#B45309',
            };
      }
      return isDark
        ? {
            bg: '#1E293B',
            border: '#334155',
            text: '#E2E8F0',
            subtext: '#94A3B8',
          }
        : {
            bg: '#F8FAFC',
            border: '#E2E8F0',
            text: '#334155',
            subtext: '#64748B',
          };
    }

    const meta = CATEGORY_META[item.category] || CATEGORY_META.system_apps;
    if (isDark) {
      return {
        bg: meta.darkTileBg,
        border: isHighlighted
          ? '#3B82F6'
          : isSelected
          ? '#10B981'
          : meta.darkTileBorder,
        text: meta.darkTileText,
        subtext: meta.darkTileSubtext,
      };
    }

    return {
      bg: meta.tileBg,
      border: isHighlighted ? '#2563EB' : isSelected ? '#059669' : meta.tileBorder,
      text: meta.tileText,
      subtext: meta.tileSubtext,
    };
  };

  if (tiles.length === 0) {
    return (
      <div
        ref={containerRef}
        className="w-full h-[440px] bg-slate-50/70 dark:bg-slate-900/50 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl flex flex-col items-center justify-center text-slate-400 p-6 text-center"
      >
        <Folder className="w-8 h-8 mb-2 text-slate-300 dark:text-slate-600" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          No items match the current view in this directory
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
          Try clearing the category filter or navigating up to the parent directory.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[460px] bg-slate-100/70 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden select-none"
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
            (item.path === highlightedPath ||
              highlightedPath.startsWith(item.path + '/'))
        );

        const colors = getTileStyle(item, isSelected, isHighlighted);
        const showTitle = tile.width >= 52 && tile.height >= 24;
        const showSize = tile.width >= 64 && tile.height >= 42 && tile.subTiles.length === 0;
        const showInlineSize = tile.width >= 135 && tile.height >= 24;

        return (
          <div
            key={tile.id}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              if (isClickable) {
                onSelectDirectory(item.path);
              }
            }}
            onKeyDown={(e) => {
              if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onSelectDirectory(item.path);
              }
            }}
            onMouseMove={(e) => {
              setHoveredTile({
                node: item,
                percent: tile.percentOfParent,
                clientX: e.clientX,
                clientY: e.clientY,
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
            className={`absolute rounded-lg border transition-all duration-150 overflow-hidden group ${
              isClickable ? 'cursor-pointer hover:brightness-[0.97] hover:shadow-xs' : 'cursor-default'
            } ${isHighlighted ? 'ring-2 ring-blue-500 z-10' : ''}`}
          >
            {/* Tile header */}
            {showTitle && (
              <div className="px-2 py-1 flex items-center justify-between gap-1 min-w-0">
                <div className="flex items-center gap-1 min-w-0">
                  {item.type === 'directory' ? (
                    <Folder className="w-3 h-3 shrink-0 opacity-70" />
                  ) : item.type === 'aggregated' ? (
                    <Layers className="w-3 h-3 shrink-0 opacity-60" />
                  ) : (
                    <FileText className="w-3 h-3 shrink-0 opacity-60" />
                  )}
                  <span className="text-[11px] font-semibold truncate leading-tight">
                    {item.name}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isSelected && (
                    <span
                      title="Selected for cleanup"
                      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-600 text-white"
                    >
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                  {!isSelected && item.safetyLevel === 'safe' && tile.width > 95 && (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  )}
                  {!isSelected && item.safetyLevel === 'review' && tile.width > 95 && (
                    <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                  )}
                  {showInlineSize && (
                    <span
                      style={{ color: colors.subtext }}
                      className="text-[10px] font-medium tabular-nums"
                    >
                      {formatBytes(item.size)}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Standalone size & percentage when there are no nested sub-tiles */}
            {showSize && !showInlineSize && (
              <div className="px-2 pb-1.5 flex items-baseline justify-between gap-1">
                <span
                  style={{ color: colors.subtext }}
                  className="text-[11px] font-medium tabular-nums"
                >
                  {formatBytes(item.size)}
                </span>
                {tile.width >= 95 && (
                  <span className="text-[10px] opacity-65 tabular-nums">
                    {tile.percentOfParent.toFixed(1)}%
                  </span>
                )}
              </div>
            )}

            {showSize && showInlineSize && tile.height >= 54 && (
              <div className="px-2 pb-1.5 flex items-center justify-between text-[10px] opacity-70">
                <span className="truncate">
                  {CATEGORY_META[item.category]?.shortLabel}
                </span>
                <span className="tabular-nums">{tile.percentOfParent.toFixed(1)}%</span>
              </div>
            )}

            {/* Nested Sub-Tiles for visual prominence of large directories */}
            {tile.subTiles.map((sub) => {
              const subSelected = Boolean(
                sub.data.recommendationId &&
                  selectedRecommendationIds.has(sub.data.recommendationId)
              );
              const subHighlighted = Boolean(
                highlightedPath && sub.data.path === highlightedPath
              );
              const subColors = getTileStyle(sub.data, subSelected, subHighlighted);
              const canShowSubLabel = sub.width >= 48 && sub.height >= 20;
              const canShowSubSize = sub.width >= 60 && sub.height >= 34;

              return (
                <div
                  key={sub.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (sub.data.type === 'directory') {
                      onSelectDirectory(sub.data.path);
                    } else if (isClickable) {
                      onSelectDirectory(item.path);
                    }
                  }}
                  onMouseMove={(e) => {
                    e.stopPropagation();
                    setHoveredTile({
                      node: sub.data,
                      percent: (sub.data.size / Math.max(node.size, 1)) * 100,
                      clientX: e.clientX,
                      clientY: e.clientY,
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
                  className={`absolute rounded border transition-colors hover:brightness-95 overflow-hidden px-1.5 py-1 flex flex-col justify-between ${
                    subHighlighted ? 'ring-2 ring-blue-500 z-10' : ''
                  }`}
                >
                  {canShowSubLabel && (
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-[10px] font-medium truncate leading-tight">
                        {sub.data.name}
                      </span>
                      {subSelected && (
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-2 h-2 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  )}
                  {canShowSubSize && (
                    <span
                      style={{ color: subColors.subtext }}
                      className="text-[9px] font-medium tabular-nums leading-none"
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

      {/* Floating Hover Tooltip */}
      {hoveredTile && (
        <div
          style={{
            left: `${Math.min(
              dimensions.width - 265,
              Math.max(12, hoveredTile.clientX - (containerRef.current?.getBoundingClientRect().left || 0) + 14)
            )}px`,
            top: `${Math.min(
              dimensions.height - 135,
              Math.max(12, hoveredTile.clientY - (containerRef.current?.getBoundingClientRect().top || 0) + 14)
            )}px`,
          }}
          className="pointer-events-none absolute z-30 w-64 bg-slate-900/95 text-white rounded-lg p-2.5 shadow-lg border border-slate-700/80 text-xs backdrop-blur-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold truncate text-white">
              {hoveredTile.node.name}
            </span>
            <span className="font-semibold text-emerald-400 tabular-nums shrink-0">
              {formatBytes(hoveredTile.node.size)}
            </span>
          </div>

          <div className="text-[11px] text-slate-300 truncate mt-0.5 font-mono">
            {shortenHomePath(hoveredTile.node.path, homeDir)}
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-700/80 flex items-center justify-between text-[11px] text-slate-300">
            <span>{CATEGORY_META[hoveredTile.node.category]?.label}</span>
            <span className="tabular-nums">
              {hoveredTile.percent.toFixed(1)}% · {formatNumber(hoveredTile.node.itemCount)} items
            </span>
          </div>

          {hoveredTile.node.safetyLevel && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
              <span
                className={`px-1.5 py-0.5 rounded font-medium ${
                  hoveredTile.node.safetyLevel === 'safe'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {hoveredTile.node.safetyLevel === 'safe'
                  ? 'Safe to remove'
                  : 'Needs review'}
              </span>
              {hoveredTile.node.type === 'directory' && (
                <span className="text-slate-400">Click to open</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
