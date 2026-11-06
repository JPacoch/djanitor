import {
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import React from 'react';
import { formatBytes } from '../utils/format';

interface StorageSummaryProps {
  currentFreeBytes: number;
  totalDiskBytes: number;
  freeAfterCleanupBytes: number;
  recoverableSelectedBytes: number;
  safeToRemoveBytes: number;
  safeCount: number;
  needsReviewBytes: number;
  reviewCount: number;
  notScannedBytes: number;
  excludedCount: number;
  permissionErrorsCount: number;
  onSelectSafeItems: () => void;
}

export const StorageSummary: React.FC<StorageSummaryProps> = ({
  currentFreeBytes,
  totalDiskBytes,
  freeAfterCleanupBytes,
  recoverableSelectedBytes,
  safeToRemoveBytes,
  safeCount,
  needsReviewBytes,
  reviewCount,
  notScannedBytes,
  excludedCount,
  permissionErrorsCount,
}) => {
  const freeGainPercent =
    currentFreeBytes > 0
      ? Math.min(999, Math.round((recoverableSelectedBytes / currentFreeBytes) * 100))
      : 0;

  return (
    <section
      aria-label="Storage summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
    >
      {/* 1. Free after cleanup */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between transition-colors hover:border-slate-300">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 tracking-tight uppercase">
            Free after cleanup
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
            <Sparkles className="w-3 h-3" />
            {recoverableSelectedBytes > 0
              ? `+${formatBytes(recoverableSelectedBytes)}`
              : 'None selected'}
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-slate-900 tabular-nums tracking-tight">
            {formatBytes(freeAfterCleanupBytes)}
          </span>
          {totalDiskBytes > 0 && (
            <span className="text-xs text-slate-400 tabular-nums">
              of {formatBytes(totalDiskBytes, 0)}
            </span>
          )}
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-slate-400" />
            Current free: <strong className="font-medium text-slate-700 tabular-nums">{formatBytes(currentFreeBytes)}</strong>
          </span>
          {recoverableSelectedBytes > 0 && freeGainPercent > 0 && (
            <span className="text-emerald-600 font-medium tabular-nums">
              +{freeGainPercent}% free
            </span>
          )}
        </div>
      </div>

      {/* 2. Safe to remove */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between transition-colors hover:border-slate-300">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 tracking-tight uppercase">
            Safe to remove
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
            <CheckCircle2 className="w-3 h-3" />
            {safeCount} {safeCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-emerald-700 tabular-nums tracking-tight">
            {formatBytes(safeToRemoveBytes)}
          </span>
          <span className="text-xs text-slate-400">reclaimable caches</span>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Package &amp; build caches</span>
          <span className="text-emerald-700 font-medium">Low risk</span>
        </div>
      </div>

      {/* 3. Needs review */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between transition-colors hover:border-slate-300">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 tracking-tight uppercase">
            Needs review
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/70 tabular-nums">
            <AlertTriangle className="w-3 h-3" />
            {reviewCount} {reviewCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-amber-700 tabular-nums tracking-tight">
            {formatBytes(needsReviewBytes)}
          </span>
          <span className="text-xs text-slate-400">confirm before delete</span>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>SDKs, LLMs &amp; node_modules</span>
          <span className="text-amber-700 font-medium">Verify usage</span>
        </div>
      </div>

      {/* 4. Not scanned */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs flex flex-col justify-between transition-colors hover:border-slate-300">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 tracking-tight uppercase">
            Not scanned
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 tabular-nums">
            <ShieldAlert className="w-3 h-3" />
            Protected
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-slate-700 tabular-nums tracking-tight">
            {formatBytes(notScannedBytes)}
          </span>
          <span className="text-xs text-slate-400">system &amp; excluded</span>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>OS, system &amp; excluded mounts</span>
          <span className="tabular-nums text-slate-600">
            {excludedCount} sys
            {permissionErrorsCount > 0 ? ` · ${permissionErrorsCount} locked` : ''}
          </span>
        </div>
      </div>
    </section>
  );
};
