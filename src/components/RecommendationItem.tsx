import { ChevronDown, ChevronRight, Crosshair, Terminal } from 'lucide-react';
import { useState } from 'react';
import type { Recommendation } from '../types';
import {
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

export function RecommendationItem({
  item,
  homeDir,
  isSelected,
  onToggle,
  onLocateInExplorer,
}: RecommendationItemProps) {
  const [expanded, setExpanded] = useState(false);
  const isSafe = item.safetyLevel === 'safe';
  const shortPath = shortenHomePath(item.path, homeDir);

  return (
    <div
      className={`rounded-xl border transition-[background-color,border-color] duration-150 ${
        isSelected
          ? isSafe
            ? 'bg-[var(--safe-bg)] border-[var(--safe-border)]'
            : 'bg-[var(--review-bg)] border-[var(--review-border)]'
          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
      }`}
    >
      <div className="p-3 flex items-start gap-2.5">
        <input
          id={`rec-${item.id}`}
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(item.id)}
          className="mt-0.5 w-4 h-4 rounded border-[var(--border-strong)] cursor-pointer shrink-0 accent-emerald-600"
        />

        <div className="flex-1 min-w-0">
          <label
            htmlFor={`rec-${item.id}`}
            className="block cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-primary)] leading-snug truncate">
                {item.title}
              </span>
              <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                {formatBytes(item.estimatedRecoverable)}
              </span>
            </div>

            <div
              title={item.path}
              className="text-[11px] text-[var(--text-tertiary)] font-mono truncate mt-0.5"
            >
              {shortPath}
            </div>
          </label>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] text-[var(--text-tertiary)] min-w-0">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                  isSafe
                    ? 'bg-[var(--safe-bg)] text-[var(--safe-text)]'
                    : 'bg-[var(--review-bg)] text-[var(--review-text)]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSafe ? 'bg-[var(--safe-solid)]' : 'bg-[var(--review-solid)]'
                  }`}
                />
                {isSafe ? 'Safe' : 'Review'}
              </span>
              {item.lastModified && (
                <span className="tabular-nums shrink-0">
                  {formatRelativeAge(item.lastModified)}
                </span>
              )}
            </div>

            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 shrink-0 cursor-pointer"
            >
              Details
              {expanded ? (
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="px-3.5 pb-3 pt-2.5 border-t border-[var(--border-subtle)] text-xs space-y-2">
          <p className="text-[var(--text-secondary)] leading-relaxed">{item.reason}</p>
          <p className="text-[11px] text-[var(--text-tertiary)] leading-relaxed">
            {item.cleanupImpact}
          </p>

          {item.sharedWarning && (
            <p className="text-[11px] text-[var(--review-text)] bg-[var(--review-bg)] rounded-lg px-2.5 py-1.5">
              {item.sharedWarning}
            </p>
          )}

          {item.nativeCommand && (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] font-mono bg-[var(--bg-subtle)] rounded-lg px-2.5 py-1.5">
              <Terminal className="w-3 h-3 text-[var(--text-tertiary)] shrink-0" strokeWidth={1.75} />
              <span className="truncate">{item.nativeCommand}</span>
            </div>
          )}

          <div className="pt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-tertiary)] font-mono truncate">
              {item.path}
            </span>
            <button
              type="button"
              onClick={() => onLocateInExplorer(item.path)}
              className="btn-press inline-flex items-center gap-1 ps-2 pe-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text-primary)] shrink-0 cursor-pointer"
            >
              <Crosshair className="w-3 h-3" strokeWidth={1.75} />
              Locate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
