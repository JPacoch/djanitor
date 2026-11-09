import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Info,
  Terminal,
} from 'lucide-react';
import React, { useState } from 'react';
import type { Recommendation } from '../types';
import {
  CATEGORY_META,
  formatBytes,
  formatRelativeAge,
  shortenHomePath,
} from '../utils/format';

interface RecommendationItemProps {
  item: Recommendation;
  homeDir: string;
  isSelected: boolean;
  onToggle: (id: string) => void;
  onLocateInExplorer: (path: string) => void;
}

export const RecommendationItem: React.FC<RecommendationItemProps> = ({
  item,
  homeDir,
  isSelected,
  onToggle,
  onLocateInExplorer,
}) => {
  const [expanded, setExpanded] = useState<boolean>(false);
  const isSafe = item.safetyLevel === 'safe';
  const catMeta = CATEGORY_META[item.category] || CATEGORY_META.system_apps;
  const shortPath = shortenHomePath(item.path, homeDir);

  return (
    <div
      className={`rounded-lg border transition-all ${
        isSelected
          ? isSafe
            ? 'bg-emerald-50/35 dark:bg-emerald-950/30 border-emerald-300/90 dark:border-emerald-700/80'
            : 'bg-amber-50/35 dark:bg-amber-950/30 border-amber-300/90 dark:border-amber-700/80'
          : 'bg-white dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="p-3 flex items-start gap-2.5">
        {/* Selection checkbox */}
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(item.id)}
          aria-label={`Select ${item.title}`}
          className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-slate-900 focus:ring-slate-900 cursor-pointer shrink-0 accent-emerald-600"
        />

        {/* Main Content */}
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => onToggle(item.id)}
        >
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">
              {item.title}
            </h4>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
              {formatBytes(item.estimatedRecoverable)}
            </span>
          </div>

          <div
            title={item.path}
            className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5"
          >
            {shortPath}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Safety Classification Badge */}
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                  isSafe
                    ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/80'
                    : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/80'
                }`}
              >
                {isSafe ? (
                  <CheckCircle2 className="w-2.5 h-2.5" />
                ) : (
                  <AlertTriangle className="w-2.5 h-2.5" />
                )}
                {isSafe ? 'Safe' : 'Review'}
              </span>

              {/* Category Badge */}
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${catMeta.badgeBg} ${catMeta.badgeText}`}
              >
                {catMeta.shortLabel}
              </span>

              {item.lastModified && (
                <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {formatRelativeAge(item.lastModified)}
                </span>
              )}
            </div>

            {/* Expand Details Toggle */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((v) => !v);
              }}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              Details
              {expanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Details Drawer */}
      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 text-xs space-y-2 rounded-b-lg">
          <div className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
            <Info className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-medium text-slate-700 dark:text-slate-200">Why identified: </span>
              {item.reason}
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
            <span className="font-medium text-slate-700 dark:text-slate-200">Cleanup impact: </span>
            {item.cleanupImpact}
          </div>

          {item.sharedWarning && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/70 rounded px-2 py-1 ml-5">
              <strong>Shared cache note:</strong> {item.sharedWarning}
            </div>
          )}

          {item.nativeCommand && (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 pl-5 font-mono">
              <Terminal className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
              <span>Tool command: {item.nativeCommand}</span>
            </div>
          )}

          <div className="pt-1 pl-5 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate">
              {item.path}
            </span>
            <button
              type="button"
              onClick={() => onLocateInExplorer(item.path)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0 shadow-2xs cursor-pointer"
            >
              <Crosshair className="w-3 h-3" />
              Locate in treemap
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
