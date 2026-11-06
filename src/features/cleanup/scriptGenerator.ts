import type {
  CleanupOperationDetail,
  CleanupScriptRequest,
  CleanupScriptResponse,
  Recommendation,
} from '../../types';
import { deduplicateSelectedRecommendations, formatBytes } from '../../utils/format';

function escapeBashSingleQuoted(str: string): string {
  // Safely wrap in single quotes and escape any embedded single quote as '\''
  return `'${str.replace(/'/g, `'\\''`)}'`;
}

function escapePowerShellSingleQuoted(str: string): string {
  // In PowerShell single-quoted strings, single quotes are escaped by doubling ''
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

  const {
    deduplicated,
    rawTotalBytes,
    deduplicatedBytes,
    overlappingPaths,
  } = deduplicateSelectedRecommendations(rawSelected);

  const isWindows = req.targetOs === 'win32';
  const shellName = isWindows ? 'powershell' : 'bash';
  const fileExtension = isWindows ? '.ps1' : '.sh';

  const safeCount = deduplicated.filter((r) => r.safetyLevel === 'safe').length;
  const reviewCount = deduplicated.filter((r) => r.safetyLevel === 'review').length;

  const warnings: string[] = [];
  if (overlappingPaths.length > 0) {
    warnings.push(
      `Deduplicated ${overlappingPaths.length} nested sub-path(s) already covered by a selected parent directory.`
    );
  }
  if (reviewCount > 0) {
    warnings.push(
      `Includes ${reviewCount} item(s) classified as "Review First". Verify no active builds, emulators, or needed AI models are selected.`
    );
  }

  const operations: CleanupOperationDetail[] = deduplicated.map((rec) => {
    const command = buildSingleCommandPreview(rec, isWindows, req.dryRun);
    return {
      id: rec.id,
      title: rec.title,
      path: rec.path,
      safetyLevel: rec.safetyLevel,
      estimatedBytes: rec.estimatedRecoverable,
      command,
      explanation: `${rec.reason} (${rec.cleanupImpact})`,
      requiresConfirmation: rec.safetyLevel === 'review',
    };
  });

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
  } else {
    const quoted = escapeBashSingleQuoted(rec.path);
    return dryRun ? `echo "[DRY-RUN] Would remove: ${rec.path}"` : `rm -rf -- ${quoted}`;
  }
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
    `# ==============================================================================`,
    `# djanitor — Generated Disk Space Cleanup Script`,
    `# Generated at: ${timestamp}`,
    `# Mode:         ${dryRun ? 'DRY-RUN (Simulation only — no files will be deleted)' : 'LIVE EXECUTION (Requires interactive confirmation)'}`,
    `# Selected:     ${items.length} item(s) (~${formattedTotal} estimated reclaimable)`,
    `# ==============================================================================`,
    `set -euo pipefail`,
    ``,
    `DRY_RUN=${dryRun ? '1' : '0'}`,
    `if [[ "\${1:-}" == "--dry-run" ]]; then`,
    `  DRY_RUN=1`,
    `fi`,
    ``,
    `echo "=================================================================="`,
    `echo " djanitor — Disk Space Cleanup Assistant"`,
    `echo " Items selected: ${items.length} (~${formattedTotal} estimated)"`,
    `if [[ "$DRY_RUN" -eq 1 ]]; then`,
    `  echo " Mode: DRY-RUN (No files or directories will be modified)"`,
    `else`,
    `  echo " Mode: LIVE DELETION"`,
    `fi`,
    `echo "=================================================================="`,
    `echo ""`,
    ``,
    `# Safety function to validate target path before removal`,
    `cleanup_target() {`,
    `  local target_path="$1"`,
    `  local label="$2"`,
    `  local safety="$3"`,
    ``,
    `  echo "------------------------------------------------------------------"`,
    `  echo "Target: $label [$safety]"`,
    `  echo "Path:   $target_path"`,
    ``,
    `  if [[ -z "$target_path" || "$target_path" == "/" || "$target_path" == "$HOME" ]]; then`,
    `    echo "  [ABORT] Refusing to delete protected root or home directory."`,
    `    return 1`,
    `  fi`,
    ``,
    `  if [[ ! -e "$target_path" ]]; then`,
    `    echo "  [SKIP] Path does not exist (already cleaned)."`,
    `    return 0`,
    `  fi`,
    ``,
    `  if [[ -L "$target_path" ]]; then`,
    `    echo "  [SKIP] Target is a symbolic link; skipping for safety."`,
    `    return 0`,
    `  fi`,
    ``,
    `  local current_size`,
    `  current_size=$(du -sh -- "$target_path" 2>/dev/null | cut -f1 || echo "unknown")`,
    `  echo "  Current size on disk: $current_size"`,
    ``,
    `  if [[ "$DRY_RUN" -eq 1 ]]; then`,
    `    echo "  [DRY-RUN] Would execute: rm -rf -- '$target_path'"`,
    `  else`,
    `    rm -rf -- "$target_path"`,
    `    echo "  [REMOVED] Successfully cleaned $target_path"`,
    `  fi`,
    `}`,
    ``,
  ];

  if (!dryRun && items.length > 0) {
    lines.push(
      `read -r -p "Proceed with removing ${items.length} selected item(s) (~${formattedTotal})? [y/N] " confirm`,
      `if [[ ! "$confirm" =~ ^[Yy]$ ]]; then`,
      `  echo "Cleanup cancelled by user. No files were deleted."`,
      `  exit 0`,
      `fi`,
      `echo ""`
    );
  }

  items.forEach((item, idx) => {
    const quotedPath = escapeBashSingleQuoted(item.path);
    const quotedTitle = escapeBashSingleQuoted(item.title);
    const safetyTag = item.safetyLevel === 'safe' ? 'SAFE TO REMOVE' : 'REVIEW FIRST';
    lines.push(
      `# [${idx + 1}/${items.length}] ${item.title} (~${formatBytes(item.estimatedRecoverable)})`,
      `# Reason: ${item.reason}`,
      `cleanup_target ${quotedPath} ${quotedTitle} '${safetyTag}'`,
      ``
    );
  });

  lines.push(
    `echo "------------------------------------------------------------------"`,
    `if [[ "$DRY_RUN" -eq 1 ]]; then`,
    `  echo "Dry-run complete. Re-run without --dry-run to perform cleanup."`,
    `else`,
    `  echo "Cleanup complete! Storage space has been reclaimed."`,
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
    `# ==============================================================================`,
    `# djanitor — Generated PowerShell Cleanup Script`,
    `# Generated at: ${timestamp}`,
    `# Mode:         ${dryRun ? 'DRY-RUN (Simulation only)' : 'LIVE EXECUTION (Requires interactive confirmation)'}`,
    `# Selected:     ${items.length} item(s) (~${formattedTotal} estimated reclaimable)`,
    `# ==============================================================================`,
    `param(`,
    `    [switch]$DryRun = $${dryRun ? 'true' : 'false'}`,
    `)`,
    ``,
    `$ErrorActionPreference = 'Stop'`,
    ``,
    `Write-Host "==================================================================" -ForegroundColor Cyan`,
    `Write-Host " djanitor — Disk Space Cleanup Assistant"`,
    `Write-Host " Items selected: ${items.length} (~${formattedTotal} estimated)"`,
    `if ($DryRun) {`,
    `    Write-Host " Mode: DRY-RUN (No files or directories will be modified)" -ForegroundColor Yellow`,
    `} else {`,
    `    Write-Host " Mode: LIVE DELETION" -ForegroundColor Red`,
    `}`,
    `Write-Host "==================================================================" -ForegroundColor Cyan`,
    `Write-Host ""`,
    ``,
    `function Invoke-SafeCleanup {`,
    `    param(`,
    `        [Parameter(Mandatory=$true)][string]$TargetPath,`,
    `        [Parameter(Mandatory=$true)][string]$Label,`,
    `        [Parameter(Mandatory=$true)][string]$Safety`,
    `    )`,
    `    Write-Host "------------------------------------------------------------------"`,
    `    Write-Host "Target: $Label [$Safety]"`,
    `    Write-Host "Path:   $TargetPath"`,
    ``,
    `    if ([string]::IsNullOrWhiteSpace($TargetPath) -or $TargetPath -eq $HOME -or $TargetPath -match '^[A-Za-z]:\\\\?$') {`,
    `        Write-Warning "  [ABORT] Refusing to delete protected root or home directory."`,
    `        return`,
    `    }`,
    ``,
    `    if (-not (Test-Path -LiteralPath $TargetPath)) {`,
    `        Write-Host "  [SKIP] Path does not exist (already cleaned)." -ForegroundColor DarkGray`,
    `        return`,
    `    }`,
    ``,
    `    $item = Get-Item -LiteralPath $TargetPath -Force`,
    `    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {`,
    `        Write-Warning "  [SKIP] Target is a symlink/junction; skipping for safety."`,
    `        return`,
    `    }`,
    ``,
    `    if ($DryRun) {`,
    `        Remove-Item -LiteralPath $TargetPath -Recurse -Force -WhatIf`,
    `    } else {`,
    `        Remove-Item -LiteralPath $TargetPath -Recurse -Force`,
    `        Write-Host "  [REMOVED] Successfully cleaned $TargetPath" -ForegroundColor Green`,
    `    }`,
    `}`,
    ``,
  ];

  if (!dryRun && items.length > 0) {
    lines.push(
      `$confirm = Read-Host "Proceed with removing ${items.length} selected item(s) (~${formattedTotal})? [y/N]"`,
      `if ($confirm -notmatch '^[Yy]$') {`,
      `    Write-Host "Cleanup cancelled by user. No files were deleted." -ForegroundColor Yellow`,
      `    exit 0`,
      `}`,
      `Write-Host ""`
    );
  }

  items.forEach((item, idx) => {
    const quotedPath = escapePowerShellSingleQuoted(item.path);
    const quotedTitle = escapePowerShellSingleQuoted(item.title);
    const safetyTag = item.safetyLevel === 'safe' ? 'SAFE TO REMOVE' : 'REVIEW FIRST';
    lines.push(
      `# [${idx + 1}/${items.length}] ${item.title} (~${formatBytes(item.estimatedRecoverable)})`,
      `# Reason: ${item.reason}`,
      `Invoke-SafeCleanup -TargetPath ${quotedPath} -Label ${quotedTitle} -Safety '${safetyTag}'`,
      ``
    );
  });

  lines.push(
    `Write-Host "------------------------------------------------------------------"`,
    `if ($DryRun) {`,
    `    Write-Host "Dry-run complete. Re-run with -DryRun:$false to perform cleanup." -ForegroundColor Yellow`,
    `} else {`,
    `    Write-Host "Cleanup complete! Storage space has been reclaimed." -ForegroundColor Green`,
    `}`
  );

  return lines.join('\n');
}
