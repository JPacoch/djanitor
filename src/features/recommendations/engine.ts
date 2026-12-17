import type { FileTreeNode, Recommendation, StorageCategory } from '../../types';
import { normalizePath } from '../../utils/format';
import { RECOMMENDATION_RULES, type RecommendationRuleContext } from './rules';

const MEDIA_DOC_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.md', '.csv',
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.mp4', '.mov', '.mkv', '.mp3', '.wav', '.zip', '.tar', '.gz',
]);

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.rs', '.go', '.java', '.kt', '.c', '.cpp', '.h', '.cs', '.rb', '.php', '.json', '.yaml', '.yml', '.toml',
]);

export function classifyPathCategory(
  fullPath: string,
  name: string,
  homeDir: string,
  isDirectory: boolean
): StorageCategory {
  const norm = normalizePath(fullPath);
  const normHome = normalizePath(homeDir);
  const rel = norm.startsWith(normHome + '/') ? norm.slice(normHome.length + 1) : norm;
  const lowerRel = rel.toLowerCase();
  const lowerName = name.toLowerCase();

  if (
    lowerRel.includes('.ollama') ||
    lowerRel.includes('huggingface') ||
    lowerRel.includes('.cache/torch') ||
    lowerRel.includes('lm-studio') ||
    lowerName.endsWith('.gguf') ||
    lowerName.endsWith('.safetensors')
  ) {
    return 'ai_models';
  }

  if (
    lowerRel.includes('android/sdk') ||
    lowerRel.includes('.android') ||
    lowerRel.includes('xcode/deriveddata') ||
    lowerRel.includes('coresimulator') ||
    lowerRel.includes('cocoapods')
  ) {
    return 'mobile_sdks';
  }

  if (
    lowerRel.startsWith('.cache/') ||
    lowerRel === '.cache' ||
    lowerRel.startsWith('.npm') ||
    lowerRel.startsWith('.pnpm-store') ||
    lowerRel.includes('.bun/install/cache') ||
    lowerRel.includes('.gradle/caches') ||
    lowerRel.includes('.cargo/registry') ||
    lowerRel.includes('library/caches') ||
    lowerRel.includes('appdata/local/npm-cache') ||
    lowerRel.includes('appdata/local/pip/cache')
  ) {
    return 'package_caches';
  }

  if (
    lowerRel.startsWith('.bun') ||
    lowerRel.startsWith('.cargo') ||
    lowerRel.startsWith('.rustup') ||
    lowerRel.startsWith('.nvm') ||
    lowerRel.startsWith('.pyenv') ||
    lowerRel.startsWith('.vscode') ||
    lowerRel.startsWith('.cursor') ||
    lowerRel.startsWith('.gemini') ||
    lowerRel.startsWith('.docker') ||
    lowerRel.startsWith('.gradle') ||
    lowerRel.startsWith('.m2') ||
    lowerName === '.venv' ||
    lowerName === 'venv'
  ) {
    return 'dev_tools';
  }

  if (
    lowerRel.startsWith('documents') ||
    lowerRel.startsWith('downloads') ||
    lowerRel.startsWith('pictures') ||
    lowerRel.startsWith('videos') ||
    lowerRel.startsWith('music') ||
    lowerRel.startsWith('desktop')
  ) {
    return 'documents_media';
  }

  if (
    lowerRel.startsWith('personal') ||
    lowerRel.startsWith('projects') ||
    lowerRel.startsWith('workspace') ||
    lowerRel.startsWith('repos') ||
    lowerRel.startsWith('src') ||
    lowerRel.startsWith('dev') ||
    lowerRel.startsWith('code') ||
    lowerName === 'node_modules' ||
    lowerName === '.next' ||
    lowerName === '.turbo' ||
    lowerName === '.git'
  ) {
    return 'code_projects';
  }

  if (!isDirectory) {
    const dotIdx = lowerName.lastIndexOf('.');
    const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';
    if (MEDIA_DOC_EXTENSIONS.has(ext)) return 'documents_media';
    if (CODE_EXTENSIONS.has(ext)) return 'code_projects';
  }

  return 'system_apps';
}

export function matchRecommendationRule(
  fullPath: string,
  name: string,
  size: number,
  homeDir: string,
  activeWorkspacePath: string,
  lastModified?: number
): { recommendation: Recommendation; stopDescending: boolean } | null {
  if (size <= 0) return null;

  const normalizedPath = normalizePath(fullPath);
  const normHome = normalizePath(homeDir);
  const relativeToHome = normalizedPath.startsWith(normHome + '/')
    ? normalizedPath.slice(normHome.length + 1)
    : normalizedPath;

  const ctx: RecommendationRuleContext = {
    fullPath,
    normalizedPath,
    relativeToHome,
    name,
    size,
    lastModified,
    activeWorkspacePath,
  };

  for (const rule of RECOMMENDATION_RULES) {
    if (!rule.matches(ctx)) continue;

    const safetyLevel =
      typeof rule.safetyLevel === 'function' ? rule.safetyLevel(ctx) : rule.safetyLevel;
    const title = typeof rule.title === 'function' ? rule.title(ctx) : rule.title;
    const reason = typeof rule.reason === 'function' ? rule.reason(ctx) : rule.reason;
    const id = `rec_${rule.id}_${Buffer.from(normalizedPath).toString('base64url').slice(0, 16)}`;

    return {
      recommendation: {
        id,
        ruleId: rule.id,
        title,
        path: fullPath,
        category: rule.category,
        safetyLevel,
        size,
        estimatedRecoverable: size,
        reason,
        description: rule.description,
        cleanupImpact: rule.cleanupImpact,
        cleanupMethod: rule.cleanupMethod,
        nativeCommand: rule.nativeCommand,
        requiresConfirmation: safetyLevel === 'review',
        lastModified,
        sharedWarning: rule.sharedWarning,
      },
      stopDescending: Boolean(rule.stopDescendingOnMatch),
    };
  }

  return null;
}

export function annotateTreeWithRecommendations(
  node: FileTreeNode,
  recommendationsByPath: Map<string, Recommendation>
): void {
  const rec = recommendationsByPath.get(node.path);
  if (rec) {
    node.recommendationId = rec.id;
    node.safetyLevel = rec.safetyLevel;
    node.category = rec.category;
  }

  if (node.children) {
    for (const child of node.children) {
      annotateTreeWithRecommendations(child, recommendationsByPath);
    }
  }
}
