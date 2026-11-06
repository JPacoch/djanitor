import type { Recommendation, StorageCategory } from '../types';

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const value = bytes / Math.pow(k, i);
  // Use 0 decimals for B and KB, 1 or 2 for MB/GB/TB
  const effectiveDecimals = i <= 1 ? 0 : value >= 100 ? 1 : dm;
  return `${value.toFixed(effectiveDecimals)} ${sizes[i]}`;
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatRelativeAge(timestampMs?: number): string {
  if (!timestampMs) return 'Unknown age';
  const diffMs = Date.now() - timestampMs;
  if (diffMs < 0) return 'Just now';
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Modified today';
  if (days === 1) return 'Modified yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

export interface CategoryMeta {
  id: StorageCategory;
  label: string;
  shortLabel: string;
  tileBg: string;
  tileHoverBg: string;
  tileBorder: string;
  tileText: string;
  tileSubtext: string;
  badgeBg: string;
  badgeText: string;
  dotColor: string;
  hex: string;
}

export const CATEGORY_META: Record<StorageCategory, CategoryMeta> = {
  package_caches: {
    id: 'package_caches',
    label: 'Package caches',
    shortLabel: 'Caches',
    tileBg: '#EFF6FF',
    tileHoverBg: '#DBEAFE',
    tileBorder: '#BFDBFE',
    tileText: '#1E3A8A',
    tileSubtext: '#3B82F6',
    badgeBg: 'bg-blue-50 border-blue-200',
    badgeText: 'text-blue-700',
    dotColor: 'bg-blue-500',
    hex: '#3B82F6',
  },
  code_projects: {
    id: 'code_projects',
    label: 'Code projects',
    shortLabel: 'Projects',
    tileBg: '#ECFDF5',
    tileHoverBg: '#D1FAE5',
    tileBorder: '#A7F3D0',
    tileText: '#064E3B',
    tileSubtext: '#059669',
    badgeBg: 'bg-emerald-50 border-emerald-200',
    badgeText: 'text-emerald-700',
    dotColor: 'bg-emerald-500',
    hex: '#10B981',
  },
  dev_tools: {
    id: 'dev_tools',
    label: 'Development tools',
    shortLabel: 'Dev Tools',
    tileBg: '#F5F3FF',
    tileHoverBg: '#EDE9FE',
    tileBorder: '#DDD6FE',
    tileText: '#4C1D95',
    tileSubtext: '#6D28D9',
    badgeBg: 'bg-violet-50 border-violet-200',
    badgeText: 'text-violet-700',
    dotColor: 'bg-violet-500',
    hex: '#8B5CF6',
  },
  ai_models: {
    id: 'ai_models',
    label: 'AI models',
    shortLabel: 'AI Models',
    tileBg: '#FDF4FF',
    tileHoverBg: '#FAE8FF',
    tileBorder: '#F5D0FE',
    tileText: '#701A75',
    tileSubtext: '#A21CAF',
    badgeBg: 'bg-fuchsia-50 border-fuchsia-200',
    badgeText: 'text-fuchsia-700',
    dotColor: 'bg-fuchsia-500',
    hex: '#D946EF',
  },
  mobile_sdks: {
    id: 'mobile_sdks',
    label: 'iOS & Android SDKs',
    shortLabel: 'Mobile SDKs',
    tileBg: '#ECFEFF',
    tileHoverBg: '#CFFAFE',
    tileBorder: '#A5F3FC',
    tileText: '#164E63',
    tileSubtext: '#0891B2',
    badgeBg: 'bg-cyan-50 border-cyan-200',
    badgeText: 'text-cyan-700',
    dotColor: 'bg-cyan-500',
    hex: '#06B6D4',
  },
  documents_media: {
    id: 'documents_media',
    label: 'Documents & media',
    shortLabel: 'Docs & Media',
    tileBg: '#FFFBEB',
    tileHoverBg: '#FEF3C7',
    tileBorder: '#FDE68A',
    tileText: '#78350F',
    tileSubtext: '#B45309',
    badgeBg: 'bg-amber-50 border-amber-200',
    badgeText: 'text-amber-700',
    dotColor: 'bg-amber-500',
    hex: '#F59E0B',
  },
  system_apps: {
    id: 'system_apps',
    label: 'System & applications',
    shortLabel: 'System & Apps',
    tileBg: '#F8FAFC',
    tileHoverBg: '#F1F5F9',
    tileBorder: '#E2E8F0',
    tileText: '#1E293B',
    tileSubtext: '#64748B',
    badgeBg: 'bg-slate-100 border-slate-200',
    badgeText: 'text-slate-700',
    dotColor: 'bg-slate-500',
    hex: '#64748B',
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
 * Deduplicates selected recommendations so that if both a parent directory
 * (e.g. ~/.cache) and a child directory (e.g. ~/.cache/uv) are selected,
 * we don't double-count the bytes or generate redundant nested deletions.
 */
export function deduplicateSelectedRecommendations(
  selected: Recommendation[]
): {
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
    const normalizedItem = normalizeSlash(item.path);
    const hasSelectedAncestor = deduplicated.some((parent) => {
      const normalizedParent = normalizeSlash(parent.path);
      return (
        normalizedItem !== normalizedParent &&
        (normalizedItem.startsWith(normalizedParent + '/') ||
          normalizedItem.startsWith(normalizedParent + '\\'))
      );
    });

    if (hasSelectedAncestor) {
      overlappingPaths.push(item.path);
    } else {
      deduplicated.push(item);
    }
  }

  const deduplicatedBytes = deduplicated.reduce((sum, r) => sum + r.estimatedRecoverable, 0);
  return {
    deduplicated,
    rawTotalBytes,
    deduplicatedBytes,
    overlappingPaths,
  };
}

function normalizeSlash(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '');
}

export function shortenHomePath(fullPath: string, homeDir: string): string {
  if (!homeDir) return fullPath;
  const normPath = fullPath.replace(/\\/g, '/');
  const normHome = homeDir.replace(/\\/g, '/').replace(/\/+$/, '');
  if (normPath === normHome) return '~';
  if (normPath.startsWith(normHome + '/')) {
    return '~' + normPath.slice(normHome.length);
  }
  return fullPath;
}
