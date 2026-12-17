import type {
  CleanupOperationDetail,
  CleanupScriptRequest,
  CleanupScriptResponse,
  Recommendation,
} from '../../types';
import { deduplicateSelectedRecommendations, formatBytes } from '../../utils/format';

function escapeBashSingleQuoted(str: string): string {
  return `'${str.replace(/'/g, `'\\''`)}'`;
}

function escapePowerShellSingleQuoted(str: string): string {
  return `'${str.replace(/'/g, `''`)}'`;
}

function toHostPath(containerPath: string): string {
  const scanRoot = process.env.SCAN_ROOT?.replace(/\/+$/, '');
  const hostPrefix = process.env.HOST_PATH_PREFIX?.replace(/\/+$/, '');
  if (scanRoot && hostPrefix && containerPath.startsWith(scanRoot)) {
    return hostPrefix + containerPath.slice(scanRoot.length);
  }
  return containerPath;
}

export function generateCleanupScript(req: CleanupScriptRequest): CleanupScriptResponse {
  const selectedSet = new Set(req.selectedIds);
  const rawSelected = req.recommendations
    .filter((r) => selectedSet.has(r.id))
    .map((r) => ({ ...r, path: toHostPath(r.path) }));

  const { deduplicated, rawTotalBytes, deduplicatedBytes, overlappingPaths } =
    deduplicateSelectedRecommendations(rawSelected);

  const isWindows = req.targetOs === 'win32';
  const shellName = isWindows ? 'powershell' : 'bash';
  const fileExtension = isWindows ? '.ps1' : '.sh';

  const safeCount = deduplicated.filter((r) => r.safetyLevel === 'safe').length;
  const reviewCount = deduplicated.filter((r) => r.safetyLevel === 'review').length;

  const warnings: string[] = [];
  if (overlappingPaths.length > 0) {
    warnings.push(
      `Skipped ${overlappingPaths.length} nested path(s) already covered by a selected parent folder.`
    );
  }
  if (reviewCount > 0) {
    warnings.push(
      `Includes ${reviewCount} review-first item(s). Check that no active builds, emulators, or needed models are selected.`
    );
  }

  const operations: CleanupOperationDetail[] = deduplicated.map((rec) => ({
    id: rec.id,
    title: rec.title,
    path: rec.path,
    safetyLevel: rec.safetyLevel,
    estimatedBytes: rec.estimatedRecoverable,
    command: buildSingleCommandPreview(rec, isWindows, req.dryRun),
    explanation: `${rec.reason} ${rec.cleanupImpact}`,
    requiresConfirmation: rec.safetyLevel === 'review',
  }));

  const scriptContent = isWindows
    ? buildPowerShellScript(deduplicated, deduplicatedBytes, req.dryRun)
    : buildBashScript(deduplicated, deduplicatedBytes, req.dryRun);

  return {
    targetOs: req.targetOs,
    shellName,
    fileExtension,
    dryRun: req.dryRun,
    totalEstimatedBytes: rawTotalBytes,
    deduplicatedBytes,
    safeCount,
    reviewCount,
    operations,
    scriptContent,
    warnings,
  };
}

function buildSingleCommandPreview(
  rec: Recommendation,
  isWindows: boolean,
  dryRun: boolean
): string {
  if (isWindows) {
    const quoted = escapePowerShellSingleQuoted(rec.path);
    return dryRun
      ? `Write-Host "[DRY-RUN] Would remove:" ${quoted}`
      : `Remove-Item -LiteralPath ${quoted} -Recurse -Force`;
  }
  const quoted = escapeBashSingleQuoted(rec.path);
  return dryRun ? `echo "[DRY-RUN] Would remove: ${rec.path}"` : `rm -rf -- ${quoted}`;
}

function buildBashScript(
  items: Recommendation[],
  totalBytes: number,
  dryRun: boolean
): string {
  const timestamp = new Date().toISOString();
  const formattedTotal = formatBytes(totalBytes);
  const lines: string[] = [
    `#!/usr/bin/env bash`,
    `# djanitor cleanup script`,
    `# Generated: ${timestamp}`,
    `# Mode:      ${dryRun ? 'dry-run (no files deleted)' : 'live (prompts before deleting)'}`,
    `# Selected:  ${items.length} item(s) (~${formattedTotal})`,
    `set -euo pipefail`,
    ``,
    `DRY_RUN=${dryRun ? '1' : '0'}`,
    `if [[ "\${1:-}" == "--dry-run" ]]; then`,
    `  DRY_RUN=1`,
    `fi`,
    ``,
    `echo "djanitor cleanup (${items.length} items, ~${formattedTotal})"`,
    `if [[ "$DRY_RUN" -eq 1 ]]; then`,
    `  echo "Mode: dry-run (no files will be modified)"`,
    `else`,
    `  echo "Mode: live deletion"`,
    `fi`,
    `echo ""`,
    ``,
    `cleanup_target() {`,
    `  local target_path="$1"`,
    `  local label="$2"`,
    `  local safety="$3"`,
    ``,
    `  echo "Target: $label [$safety]"`,
    `  echo "Path:   $target_path"`,
    ``,
    `  if [[ -z "$target_path" || "$target_path" == "/" || "$target_path" == "$HOME" ]]; then`,
    `    echo "  [ABORT] Refusing to delete root or home directory."`,
    `    return 1`,
    `  fi`,
    ``,
    `  if [[ ! -e "$target_path" ]]; then`,
    `    echo "  [SKIP] Path no longer exists."`,
    `    return 0`,
    `  fi`,
    ``,
    `  if [[ -L "$target_path" ]]; then`,
    `    echo "  [SKIP] Target is a symlink; skipping."`,
    `    return 0`,
    `  fi`,
    ``,
    `  local current_size`,
    `  current_size=$(du -sh -- "$target_path" 2>/dev/null | cut -f1 || echo "unknown")`,
    `  echo "  Size on disk: $current_size"`,
    ``,
    `  if [[ "$DRY_RUN" -eq 1 ]]; then`,
    `    echo "  [DRY-RUN] Would run: rm -rf -- '$target_path'"`,
    `  else`,
    `    rm -rf -- "$target_path"`,
    `    echo "  [REMOVED] $target_path"`,
    `  fi`,
    `  echo ""`,
    `}`,
    ``,
  ];

  if (!dryRun && items.length > 0) {
    lines.push(
      `read -r -p "Remove ${items.length} selected item(s) (~${formattedTotal})? [y/N] " confirm`,
      `if [[ ! "$confirm" =~ ^[Yy]$ ]]; then`,
      `  echo "Cancelled. No files were deleted."`,
      `  exit 0`,
      `fi`,
      `echo ""`
    );
  }

  items.forEach((item, idx) => {
    const quotedPath = escapeBashSingleQuoted(item.path);
    const quotedTitle = escapeBashSingleQuoted(item.title);
    const safetyTag = item.safetyLevel === 'safe' ? 'SAFE' : 'REVIEW';
    lines.push(
      `# [${idx + 1}/${items.length}] ${item.title} (~${formatBytes(item.estimatedRecoverable)})`,
      `# ${item.reason}`,
      `cleanup_target ${quotedPath} ${quotedTitle} '${safetyTag}'`,
      ``
    );
  });

  lines.push(
    `if [[ "$DRY_RUN" -eq 1 ]]; then`,
    `  echo "Dry-run finished. Run without --dry-run to remove files."`,
    `else`,
    `  echo "Cleanup finished."`,
    `  df -h "$HOME" 2>/dev/null || true`,
    `fi`
  );

  return lines.join('\n');
}

function buildPowerShellScript(
  items: Recommendation[],
  totalBytes: number,
  dryRun: boolean
): string {
  const timestamp = new Date().toISOString();
  const formattedTotal = formatBytes(totalBytes);
  const lines: string[] = [
    `# djanitor cleanup script (PowerShell)`,
    `# Generated: ${timestamp}`,
    `# Mode:      ${dryRun ? 'dry-run' : 'live (prompts before deleting)'}`,
    `# Selected:  ${items.length} item(s) (~${formattedTotal})`,
    `param(`,
    `    [switch]$DryRun = $${dryRun ? 'true' : 'false'}`,
    `)`,
    ``,
    `$ErrorActionPreference = 'Stop'`,
    ``,
    `Write-Host "djanitor cleanup (${items.length} items, ~${formattedTotal})" -ForegroundColor Cyan`,
    `if ($DryRun) {`,
    `    Write-Host "Mode: dry-run (no files will be modified)" -ForegroundColor Yellow`,
    `} else {`,
    `    Write-Host "Mode: live deletion" -ForegroundColor Red`,
    `}`,
    `Write-Host ""`,
    ``,
    `function Invoke-SafeCleanup {`,
    `    param(`,
    `        [Parameter(Mandatory=$true)][string]$TargetPath,`,
    `        [Parameter(Mandatory=$true)][string]$Label,`,
    `        [Parameter(Mandatory=$true)][string]$Safety`,
    `    )`,
    `    Write-Host "Target: $Label [$Safety]"`,
    `    Write-Host "Path:   $TargetPath"`,
    ``,
    `    if ([string]::IsNullOrWhiteSpace($TargetPath) -or $TargetPath -eq $HOME -or $TargetPath -match '^[A-Za-z]:\\\\?$') {`,
    `        Write-Warning "  [ABORT] Refusing to delete root or home directory."`,
    `        return`,
    `    }`,
    ``,
    `    if (-not (Test-Path -LiteralPath $TargetPath)) {`,
    `        Write-Host "  [SKIP] Path no longer exists." -ForegroundColor DarkGray`,
    `        return`,
    `    }`,
    ``,
    `    $item = Get-Item -LiteralPath $TargetPath -Force`,
    `    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {`,
    `        Write-Warning "  [SKIP] Target is a symlink or junction; skipping."`,
    `        return`,
    `    }`,
    ``,
    `    if ($DryRun) {`,
    `        Remove-Item -LiteralPath $TargetPath -Recurse -Force -WhatIf`,
    `    } else {`,
    `        Remove-Item -LiteralPath $TargetPath -Recurse -Force`,
    `        Write-Host "  [REMOVED] $TargetPath" -ForegroundColor Green`,
    `    }`,
    `    Write-Host ""`,
    `}`,
    ``,
  ];

  if (!dryRun && items.length > 0) {
    lines.push(
      `$confirm = Read-Host "Remove ${items.length} selected item(s) (~${formattedTotal})? [y/N]"`,
      `if ($confirm -notmatch '^[Yy]$') {`,
      `    Write-Host "Cancelled. No files were deleted." -ForegroundColor Yellow`,
      `    exit 0`,
      `}`,
      `Write-Host ""`
    );
  }

  items.forEach((item, idx) => {
    const quotedPath = escapePowerShellSingleQuoted(item.path);
    const quotedTitle = escapePowerShellSingleQuoted(item.title);
    const safetyTag = item.safetyLevel === 'safe' ? 'SAFE' : 'REVIEW';
    lines.push(
      `# [${idx + 1}/${items.length}] ${item.title} (~${formatBytes(item.estimatedRecoverable)})`,
      `# ${item.reason}`,
      `Invoke-SafeCleanup -TargetPath ${quotedPath} -Label ${quotedTitle} -Safety '${safetyTag}'`,
      ``
    );
  });

  lines.push(
    `if ($DryRun) {`,
    `    Write-Host "Dry-run finished. Run with -DryRun:$false to remove files." -ForegroundColor Yellow`,
    `} else {`,
    `    Write-Host "Cleanup finished." -ForegroundColor Green`,
    `}`
  );

  return lines.join('\n');
}
