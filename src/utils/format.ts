import type { Recommendation, StorageCategory } from '../types';

export function normalizePath(p: string): string {
  const replaced = p.replace(/\\/g, '/');
  const trimmed = replaced.replace(/\/+$/, '');
  return trimmed === '' && replaced.startsWith('/') ? '/' : trimmed;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = Math.max(0, decimals);
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const value = bytes / Math.pow(k, idx);
  const effectiveDecimals = idx <= 1 ? 0 : value >= 100 ? 1 : dm;
  return `${value.toFixed(effectiveDecimals)} ${units[idx]}`;
}

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatNumber(num: number): string {
  return numberFormatter.format(num);
}

export function formatRelativeAge(timestampMs?: number): string {
  if (!timestampMs) return 'Unknown';
  const diffMs = Date.now() - timestampMs;
  if (diffMs < 0) return 'Just now';
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export interface CategoryMeta {
  id: StorageCategory;
  label: string;
  shortLabel: string;
  dotColor: string;
  barColor: string;
  tokenKey: string;
}

export const CATEGORY_META: Record<StorageCategory, CategoryMeta> = {
  package_caches: {
    id: 'package_caches',
    label: 'Package caches',
    shortLabel: 'Caches',
    dotColor: 'bg-blue-500',
    barColor: 'bg-blue-500/80',
    tokenKey: 'cache',
  },
  code_projects: {
    id: 'code_projects',
    label: 'Code projects',
    shortLabel: 'Projects',
    dotColor: 'bg-emerald-500',
    barColor: 'bg-emerald-500/80',
    tokenKey: 'code',
  },
  dev_tools: {
    id: 'dev_tools',
    label: 'Dev tools',
    shortLabel: 'Dev tools',
    dotColor: 'bg-violet-500',
    barColor: 'bg-violet-500/80',
    tokenKey: 'tools',
  },
  ai_models: {
    id: 'ai_models',
    label: 'AI models',
    shortLabel: 'AI models',
    dotColor: 'bg-fuchsia-500',
    barColor: 'bg-fuchsia-500/80',
    tokenKey: 'ai',
  },
  mobile_sdks: {
    id: 'mobile_sdks',
    label: 'Mobile SDKs',
    shortLabel: 'Mobile SDKs',
    dotColor: 'bg-cyan-500',
    barColor: 'bg-cyan-500/80',
    tokenKey: 'mobile',
  },
  documents_media: {
    id: 'documents_media',
    label: 'Documents & media',
    shortLabel: 'Docs & media',
    dotColor: 'bg-amber-500',
    barColor: 'bg-amber-500/80',
    tokenKey: 'media',
  },
  system_apps: {
    id: 'system_apps',
    label: 'System & apps',
    shortLabel: 'System',
    dotColor: 'bg-zinc-400 dark:bg-zinc-500',
    barColor: 'bg-zinc-400 dark:bg-zinc-500',
    tokenKey: 'system',
  },
};

export const ALL_CATEGORIES: StorageCategory[] = [
  'package_caches',
  'code_projects',
  'dev_tools',
  'ai_models',
  'mobile_sdks',
  'documents_media',
  'system_apps',
];

/**
 * Drops nested selections when a parent directory is also selected so reclaimed
 * space isn't double-counted and generated scripts don't delete paths twice.
 */
export function deduplicateSelectedRecommendations(selected: Recommendation[]): {
  deduplicated: Recommendation[];
  rawTotalBytes: number;
  deduplicatedBytes: number;
  overlappingPaths: string[];
} {
  const rawTotalBytes = selected.reduce((sum, r) => sum + r.estimatedRecoverable, 0);
  const sorted = [...selected].sort((a, b) => a.path.length - b.path.length);
  const deduplicated: Recommendation[] = [];
  const overlappingPaths: string[] = [];

  for (const item of sorted) {
    const normItem = normalizePath(item.path);
    const hasSelectedAncestor = deduplicated.some((parent) => {
      const normParent = normalizePath(parent.path);
      return normItem !== normParent && normItem.startsWith(normParent + '/');
    });

    if (hasSelectedAncestor) {
      overlappingPaths.push(item.path);
    } else {
      deduplicated.push(item);
    }
  }

  const deduplicatedBytes = deduplicated.reduce((sum, r) => sum + r.estimatedRecoverable, 0);
  return { deduplicated, rawTotalBytes, deduplicatedBytes, overlappingPaths };
}

export function shortenHomePath(fullPath: string, homeDir: string): string {
  if (!homeDir) return fullPath;
  const normPath = normalizePath(fullPath);
  const normHome = normalizePath(homeDir);
  if (normPath === normHome) return '~';
  if (normPath.startsWith(normHome + '/')) {
    return '~' + normPath.slice(normHome.length);
  }
  return fullPath;
}
