import { formatBytes } from '../utils/format';

interface StorageSummaryProps {
  currentFreeBytes: number;
  totalDiskBytes: number;
  scannedBytes: number;
  freeAfterCleanupBytes: number;
  recoverableSelectedBytes: number;
  safeToRemoveBytes: number;
  safeCount: number;
  allSafeSelected: boolean;
  needsReviewBytes: number;
  reviewCount: number;
  notScannedBytes: number;
  excludedCount: number;
  permissionErrorsCount: number;
  onSelectSafeItems: () => void;
}

export function StorageSummary({
  currentFreeBytes,
  totalDiskBytes,
  scannedBytes,
  freeAfterCleanupBytes,
  recoverableSelectedBytes,
  safeToRemoveBytes,
  safeCount,
  allSafeSelected,
  needsReviewBytes,
  reviewCount,
  notScannedBytes,
  excludedCount,
  permissionErrorsCount,
  onSelectSafeItems,
}: StorageSummaryProps) {
  const effectiveTotal = Math.max(
    totalDiskBytes,
    currentFreeBytes + scannedBytes + notScannedBytes,
    1
  );
  const currentFreePct = Math.min(100, Math.max(2, (currentFreeBytes / effectiveTotal) * 100));
  const projectedGainPct = Math.min(
    100 - currentFreePct,
    Math.max(0, (recoverableSelectedBytes / effectiveTotal) * 100)
  );

  const reclaimablePool = Math.max(scannedBytes, safeToRemoveBytes + needsReviewBytes, 1);
  const safeSharePct = Math.min(
    100,
    Math.max(safeToRemoveBytes > 0 ? 4 : 0, (safeToRemoveBytes / reclaimablePool) * 100)
  );
  const reviewSharePct = Math.min(
    100,
    Math.max(needsReviewBytes > 0 ? 4 : 0, (needsReviewBytes / reclaimablePool) * 100)
  );
  const notScannedPct = Math.min(
    100,
    Math.max(notScannedBytes > 0 ? 4 : 0, (notScannedBytes / effectiveTotal) * 100)
  );

  return (
    <section
      aria-label="Storage summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
    >
      {/* Free after cleanup */}
      <div className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--text-primary)]">
            Free after cleanup
          </span>
          {recoverableSelectedBytes > 0 && (
            <span className="text-[11px] font-medium text-[var(--safe-text)] bg-[var(--safe-bg)] px-2 py-0.5 rounded-full tabular-nums">
              +{formatBytes(recoverableSelectedBytes)}
            </span>
          )}
        </div>

        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums leading-none">
              {formatBytes(freeAfterCleanupBytes)}
            </span>
            {totalDiskBytes > 0 && (
              <span className="text-xs text-[var(--text-tertiary)] tabular-nums">
                of {formatBytes(totalDiskBytes, 0)}
              </span>
            )}
          </div>

          <div
            className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden flex"
            aria-hidden="true"
          >
            <div
              style={{ width: `${currentFreePct}%` }}
              className="h-full bg-[var(--text-primary)]/70 transition-[width] duration-300 ease-out"
            />
            {projectedGainPct > 0 && (
              <div
                style={{ width: `${Math.max(projectedGainPct, 2)}%` }}
                className="h-full bg-[var(--safe-solid)] transition-[width] duration-300 ease-out"
              />
            )}
          </div>
        </div>

        <p className="text-xs text-[var(--text-tertiary)] tabular-nums">
          {formatBytes(currentFreeBytes)} available now
        </p>
      </div>

      {/* Safe to remove */}
      <div className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--safe-solid)] shrink-0" />
            Safe to remove
          </span>
          <span className="text-xs text-[var(--text-tertiary)] tabular-nums">{safeCount}</span>
        </div>

        <div>
          <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums leading-none">
            {formatBytes(safeToRemoveBytes)}
          </span>
          <div
            className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden"
            aria-hidden="true"
          >
            <div
              style={{ width: `${safeSharePct}%` }}
              className="h-full rounded-full bg-[var(--safe-solid)] transition-[width] duration-300 ease-out"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text-tertiary)]">Package &amp; build caches</span>
          {safeCount > 0 && (
            <button
              type="button"
              onClick={onSelectSafeItems}
              className="font-medium text-[var(--safe-text)] hover:underline underline-offset-4 cursor-pointer shrink-0"
            >
              {allSafeSelected ? 'Deselect' : 'Select all'}
            </button>
          )}
        </div>
      </div>

      {/* Review first */}
      <div className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--review-solid)] shrink-0" />
            Review first
          </span>
          <span className="text-xs text-[var(--text-tertiary)] tabular-nums">{reviewCount}</span>
        </div>

        <div>
          <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums leading-none">
            {formatBytes(needsReviewBytes)}
          </span>
          <div
            className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden"
            aria-hidden="true"
          >
            <div
              style={{ width: `${reviewSharePct}%` }}
              className="h-full rounded-full bg-[var(--review-solid)] transition-[width] duration-300 ease-out"
            />
          </div>
        </div>

        <p className="text-xs text-[var(--text-tertiary)]">Dependencies, SDKs &amp; models</p>
      </div>

      {/* Outside scan */}
      <div className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--text-primary)]">Outside scan</span>
          <span className="text-xs text-[var(--text-tertiary)] tabular-nums">
            {formatBytes(scannedBytes)} scanned
          </span>
        </div>

        <div>
          <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums leading-none">
            {formatBytes(notScannedBytes)}
          </span>
          <div
            className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden"
            aria-hidden="true"
          >
            <div
              style={{ width: `${notScannedPct}%` }}
              className="h-full rounded-full bg-[var(--text-tertiary)]/50 transition-[width] duration-300 ease-out"
            />
          </div>
        </div>

        <p className="text-xs text-[var(--text-tertiary)] tabular-nums">
          {permissionErrorsCount > 0
            ? `${permissionErrorsCount} unreadable`
            : excludedCount > 0
            ? `${excludedCount} system mounts skipped`
            : 'System & other folders'}
        </p>
      </div>
    </section>
  );
}
