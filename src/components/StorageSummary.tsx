import {
  AlertTriangle,
  ArrowUpRight,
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
  scannedBytes: number;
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
  scannedBytes,
  freeAfterCleanupBytes,
  recoverableSelectedBytes,
  safeToRemoveBytes,
  safeCount,
  needsReviewBytes,
  reviewCount,
  notScannedBytes,
  excludedCount,
  permissionErrorsCount,
  onSelectSafeItems,
}) => {
  const effectiveTotal = Math.max(
    totalDiskBytes,
    currentFreeBytes + scannedBytes + notScannedBytes,
    1
  );
  const currentFreePct = Math.min(
    100,
    Math.max(2, (currentFreeBytes / effectiveTotal) * 100)
  );
  const projectedGainPct = Math.min(
    100 - currentFreePct,
    Math.max(0, (recoverableSelectedBytes / effectiveTotal) * 100)
  );

  const reclaimablePool = Math.max(
    scannedBytes,
    safeToRemoveBytes + needsReviewBytes,
    1
  );
  const safeSharePct = Math.min(
    100,
    Math.max(safeToRemoveBytes > 0 ? 6 : 0, (safeToRemoveBytes / reclaimablePool) * 100)
  );
  const reviewSharePct = Math.min(
    100,
    Math.max(needsReviewBytes > 0 ? 6 : 0, (needsReviewBytes / reclaimablePool) * 100)
  );
  const notScannedPct = Math.min(
    100,
    Math.max(notScannedBytes > 0 ? 6 : 0, (notScannedBytes / effectiveTotal) * 100)
  );

  return (
    <section
      aria-label="Storage summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
    >
      {/* 1. Free after cleanup */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300">
        <div className="px-3.5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <HardDrive className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xs font-semibold text-slate-800 truncate">
              Free after cleanup
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 tabular-nums shrink-0">
            <Sparkles className="w-3 h-3" />
            {recoverableSelectedBytes > 0
              ? `+${formatBytes(recoverableSelectedBytes)}`
              : '0 B staged'}
          </span>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {formatBytes(freeAfterCleanupBytes)}
              </span>
              {totalDiskBytes > 0 && (
                <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                  / {formatBytes(totalDiskBytes, 0)} capacity
                </span>
              )}
            </div>

            {/* Dual progress bar: current free + staged recovery */}
            <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${currentFreePct}%` }}
                className="h-full bg-slate-700 transition-all duration-300"
                title={`Current free: ${formatBytes(currentFreeBytes)}`}
              />
              {projectedGainPct > 0 && (
                <div
                  style={{ width: `${Math.max(projectedGainPct, 3)}%` }}
                  className="h-full bg-emerald-500 transition-all duration-300"
                  title={`Recoverable selected: +${formatBytes(recoverableSelectedBytes)}`}
                />
              )}
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Available now:{' '}
              <strong className="font-semibold text-slate-700 tabular-nums">
                {formatBytes(currentFreeBytes)}
              </strong>
            </span>
            <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium tabular-nums">
              {recoverableSelectedBytes > 0 ? (
                <>
                  <ArrowUpRight className="w-3 h-3" />
                  Staged gain
                </>
              ) : (
                <span className="text-slate-400">No items checked</span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Safe to remove */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between transition-all hover:border-emerald-300/80">
        <div className="px-3.5 py-2.5 bg-emerald-50/45 border-b border-emerald-100/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xs font-semibold text-slate-800 truncate">
              Safe to remove
            </h3>
          </div>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-emerald-700 border border-emerald-200/80 tabular-nums shrink-0">
            {safeCount} {safeCount === 1 ? 'candidate' : 'candidates'}
          </span>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-emerald-700 tabular-nums tracking-tight">
                {formatBytes(safeToRemoveBytes)}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                auto-regenerated
              </span>
            </div>

            <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${safeSharePct}%` }}
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              />
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Package &amp; build caches</span>
            <button
              type="button"
              onClick={onSelectSafeItems}
              className="text-emerald-700 hover:text-emerald-800 font-semibold underline underline-offset-2 cursor-pointer"
            >
              Toggle safe items
            </button>
          </div>
        </div>
      </div>

      {/* 3. Needs review */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between transition-all hover:border-amber-300/80">
        <div className="px-3.5 py-2.5 bg-amber-50/45 border-b border-amber-100/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xs font-semibold text-slate-800 truncate">
              Needs review
            </h3>
          </div>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-amber-700 border border-amber-200/80 tabular-nums shrink-0">
            {reviewCount} {reviewCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-amber-700 tabular-nums tracking-tight">
                {formatBytes(needsReviewBytes)}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                manual check
              </span>
            </div>

            <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${reviewSharePct}%` }}
                className="h-full bg-amber-500 rounded-full transition-all duration-300"
              />
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Deps, SDKs &amp; local LLMs</span>
            <span className="font-semibold text-amber-700">Confirm usage</span>
          </div>
        </div>
      </div>

      {/* 4. Not scanned */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300">
        <div className="px-3.5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xs font-semibold text-slate-800 truncate">
              Not scanned
            </h3>
          </div>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 tabular-nums shrink-0">
            Protected scope
          </span>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-slate-700 tabular-nums tracking-tight">
                {formatBytes(notScannedBytes)}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                outside root
              </span>
            </div>

            <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${notScannedPct}%` }}
                className="h-full bg-slate-400 rounded-full transition-all duration-300"
              />
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>System &amp; excluded mounts</span>
            <span className="tabular-nums font-medium text-slate-600">
              {excludedCount} sys
              {permissionErrorsCount > 0 ? ` · ${permissionErrorsCount} locked` : ''}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
