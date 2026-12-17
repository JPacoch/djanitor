import type { SafetyLevel, StorageCategory } from '../../types';

export interface RecommendationRuleContext {
  fullPath: string;
  normalizedPath: string;
  relativeToHome: string;
  name: string;
  size: number;
  lastModified?: number;
  activeWorkspacePath: string;
}

export interface RecommendationRule {
  id: string;
  title: string | ((ctx: RecommendationRuleContext) => string);
  category: StorageCategory;
  safetyLevel: SafetyLevel | ((ctx: RecommendationRuleContext) => SafetyLevel);
  matches: (ctx: RecommendationRuleContext) => boolean;
  reason: string | ((ctx: RecommendationRuleContext) => string);
  description: string;
  cleanupImpact: string;
  cleanupMethod: 'remove_dir' | 'remove_contents' | 'command';
  nativeCommand?: string;
  sharedWarning?: string;
  stopDescendingOnMatch?: boolean;
}

export const RECOMMENDATION_RULES: RecommendationRule[] = [
  {
    id: 'npm-cache',
    title: 'npm package cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.npm' ||
      ctx.relativeToHome === 'AppData/Local/npm-cache' ||
      ctx.normalizedPath.endsWith('/.npm/_cacache'),
    reason: 'Cached tarballs and registry metadata from past npm installs.',
    description: 'Global npm download cache (~/.npm).',
    cleanupImpact: 'Safe to delete. npm downloads packages again when needed.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'npm cache clean --force',
    stopDescendingOnMatch: true,
  },
  {
    id: 'bun-install-cache',
    title: 'Bun package cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.bun/install/cache' ||
      ctx.normalizedPath.endsWith('/.bun/install/cache'),
    reason: 'Unpacked packages cached by Bun to speed up installs.',
    description: 'Global Bun package cache (~/.bun/install/cache).',
    cleanupImpact: 'Safe to delete. Bun re-downloads packages on the next install.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'bun pm cache rm',
    sharedWarning: 'Shared across Bun projects; hard-linked files already in node_modules stay intact.',
    stopDescendingOnMatch: true,
  },
  {
    id: 'uv-cache',
    title: 'uv Python cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/uv' ||
      ctx.relativeToHome === 'Library/Caches/uv' ||
      ctx.relativeToHome === 'AppData/Local/uv/cache' ||
      ctx.normalizedPath.endsWith('/.cache/uv'),
    reason: 'Cached Python wheels, source archives, and HTTP metadata from uv.',
    description: 'uv package and wheel cache (~/.cache/uv).',
    cleanupImpact: 'Safe to delete. uv fetches wheels again when creating environments.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'uv cache clean',
    stopDescendingOnMatch: true,
  },
  {
    id: 'pip-cache',
    title: 'pip wheel cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/pip' ||
      ctx.relativeToHome === 'Library/Caches/pip' ||
      ctx.relativeToHome === 'AppData/Local/pip/Cache' ||
      ctx.normalizedPath.endsWith('/.cache/pip'),
    reason: 'Downloaded wheels and HTTP responses cached by pip.',
    description: 'Python pip download cache (~/.cache/pip).',
    cleanupImpact: 'Safe to delete. Existing Python environments are unaffected.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'pip cache purge',
    stopDescendingOnMatch: true,
  },
  {
    id: 'gradle-cache',
    title: 'Gradle build cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.gradle/caches' ||
      ctx.normalizedPath.endsWith('/.gradle/caches'),
    reason: 'Downloaded Maven/Gradle jars, transforms, and build caches.',
    description: 'Global Gradle dependency cache (~/.gradle/caches).',
    cleanupImpact: 'Safe to delete when Gradle is idle. The next build re-downloads dependencies.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'cargo-registry-cache',
    title: 'Cargo crate cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cargo/registry/cache' ||
      ctx.normalizedPath.endsWith('/.cargo/registry/cache'),
    reason: 'Compressed .crate archives downloaded from crates.io.',
    description: 'Rust Cargo registry archive cache (~/.cargo/registry/cache).',
    cleanupImpact: 'Safe to delete. Installed Rust toolchains and binaries stay untouched.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'puppeteer-cache',
    title: 'Headless browser cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/puppeteer' ||
      ctx.normalizedPath.endsWith('/.cache/puppeteer') ||
      ctx.relativeToHome === '.cache/ms-playwright',
    reason: 'Headless browser binaries downloaded by Puppeteer or Playwright.',
    description: 'Browser automation binary cache (Puppeteer / Playwright).',
    cleanupImpact: 'Safe to delete if you are not running browser tests; reinstall with the tool CLI.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'typescript-cache',
    title: 'TypeScript cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/typescript' ||
      ctx.relativeToHome === 'Library/Caches/typescript' ||
      ctx.normalizedPath.endsWith('/.cache/typescript'),
    reason: 'Automatic type acquisition and language server caches from TypeScript.',
    description: 'TypeScript language server cache (~/.cache/typescript).',
    cleanupImpact: 'Safe to delete. Editors regenerate these typings automatically.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'devtools-misc-cache',
    title: (ctx) => `Tool cache (${ctx.name})`,
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      [
        '.cache/tree-sitter',
        '.cache/oh-my-posh',
        '.cache/cloud-code',
        '.cache/copilot',
        '.cache/yarn',
        '.cache/go-build',
        '.cache/eslint',
      ].includes(ctx.relativeToHome),
    reason: (ctx) => `Temporary tool cache stored in ~/.cache/${ctx.name}.`,
    description: 'Developer tool cache under ~/.cache.',
    cleanupImpact: 'Safe to delete. Recreated automatically the next time the tool runs.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'nextjs-build',
    title: (ctx) => `Next.js build (${getProjectName(ctx.normalizedPath)})`,
    category: 'code_projects',
    safetyLevel: 'safe',
    matches: (ctx) => ctx.name === '.next' && !ctx.normalizedPath.includes('/node_modules/'),
    reason: 'Compiled Next.js bundles and build cache.',
    description: 'Project .next build folder.',
    cleanupImpact: 'Safe to delete. Recreated on the next `next dev` or `next build`.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'turbo-build',
    title: (ctx) => `Turborepo cache (${getProjectName(ctx.normalizedPath)})`,
    category: 'code_projects',
    safetyLevel: 'safe',
    matches: (ctx) => ctx.name === '.turbo' && !ctx.normalizedPath.includes('/node_modules/'),
    reason: 'Local Turborepo task logs and cached outputs.',
    description: 'Project .turbo cache folder.',
    cleanupImpact: 'Safe to delete. Only slows down the next local build replay.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'project-dist-build',
    title: (ctx) => `Build output: ${ctx.name}/ (${getProjectName(ctx.normalizedPath)})`,
    category: 'code_projects',
    safetyLevel: 'safe',
    matches: (ctx) =>
      (ctx.name === 'dist' || ctx.name === 'build') &&
      !ctx.normalizedPath.includes('/node_modules/') &&
      !ctx.normalizedPath.includes('/.bun/') &&
      !ctx.normalizedPath.includes('/.cache/') &&
      ctx.size >= 16 * 1024,
    reason: (ctx) =>
      `Compiled output directory (${ctx.name}/) inside ${getProjectName(ctx.normalizedPath)}.`,
    description: 'Compiled build output folder.',
    cleanupImpact: 'Safe to delete if the project can be rebuilt from source.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'pnpm-store',
    title: 'pnpm package store',
    category: 'package_caches',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === '.pnpm-store' ||
      ctx.relativeToHome === '.local/share/pnpm/store' ||
      ctx.normalizedPath.endsWith('/.pnpm-store'),
    reason: 'Content-addressable store hard-linked into pnpm node_modules folders.',
    description: 'Global pnpm store (~/.pnpm-store).',
    cleanupImpact: 'Prefer `pnpm store prune` to remove only unreferenced packages.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'pnpm store prune',
    sharedWarning: 'Shared across all pnpm projects on this machine.',
    stopDescendingOnMatch: true,
  },
  {
    id: 'node-modules',
    title: (ctx) => `node_modules (${getProjectName(ctx.normalizedPath)})`,
    category: 'code_projects',
    safetyLevel: 'review',
    matches: (ctx) => {
      if (ctx.name !== 'node_modules') return false;
      return ctx.normalizedPath.split('/').filter((p) => p === 'node_modules').length === 1;
    },
    reason: (ctx) => {
      const isCurrentWorkspace =
        ctx.activeWorkspacePath &&
        ctx.normalizedPath.startsWith(ctx.activeWorkspacePath.replace(/\\/g, '/'));
      if (isCurrentWorkspace) {
        return 'Dependencies for the active workspace project. Check before removing.';
      }
      return `Installed JavaScript dependencies in ${getProjectName(ctx.normalizedPath)}.`;
    },
    description: 'Project dependencies (node_modules).',
    cleanupImpact: 'Run `bun install` or `npm install` in the project to restore.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'rust-target',
    title: (ctx) => `Cargo target (${getProjectName(ctx.normalizedPath)})`,
    category: 'code_projects',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.name === 'target' &&
      !ctx.normalizedPath.includes('/node_modules/') &&
      ctx.size >= 5 * 1024 * 1024,
    reason: 'Incremental Rust or Java build artifacts and debug binaries.',
    description: 'Project target/ build folder.',
    cleanupImpact: 'Safe when no build is running. Next `cargo build` will recompile crates.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'cargo clean',
    stopDescendingOnMatch: true,
  },
  {
    id: 'ollama-models',
    title: 'Ollama model weights',
    category: 'ai_models',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === '.ollama/models' ||
      ctx.normalizedPath.endsWith('/.ollama/models'),
    reason: 'Local quantized GGUF model files and manifests for Ollama.',
    description: 'Local Ollama model storage (~/.ollama/models).',
    cleanupImpact: 'Deletes downloaded models; restoring requires running `ollama pull` again.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'huggingface-cache',
    title: 'Hugging Face / PyTorch cache',
    category: 'ai_models',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/huggingface' ||
      ctx.relativeToHome === '.cache/torch' ||
      ctx.normalizedPath.endsWith('/.cache/huggingface') ||
      ctx.normalizedPath.endsWith('/.cache/torch'),
    reason: 'Downloaded model weights, checkpoints, and datasets.',
    description: 'Local AI/ML model cache (~/.cache/huggingface or ~/.cache/torch).',
    cleanupImpact: 'Scripts using these models will need to re-download the weights.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'android-sdk-emulators',
    title: (ctx) => (ctx.name === 'avd' ? 'Android emulator images' : 'Android SDK'),
    category: 'mobile_sdks',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === 'Android/Sdk' ||
      ctx.relativeToHome === 'Library/Android/sdk' ||
      ctx.relativeToHome === 'AppData/Local/Android/Sdk' ||
      ctx.relativeToHome === '.android/avd' ||
      ctx.normalizedPath.endsWith('/Android/Sdk') ||
      ctx.normalizedPath.endsWith('/.android/avd'),
    reason: 'Android platform SDKs, NDK toolchains, and emulator disk images.',
    description: 'Android SDK and emulator storage.',
    cleanupImpact: 'Check Android Studio SDK/AVD Manager first; removing AVDs erases emulator state.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'xcode-derived-data',
    title: 'Xcode DerivedData & simulators',
    category: 'mobile_sdks',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === 'Library/Developer/Xcode/DerivedData' ||
      ctx.relativeToHome === 'Library/Developer/CoreSimulator/Devices' ||
      ctx.normalizedPath.endsWith('/Xcode/DerivedData'),
    reason: 'Xcode build indexes, symbols, and simulator runtime containers.',
    description: 'Xcode DerivedData and simulator devices.',
    cleanupImpact: 'DerivedData rebuilds on the next compile; deleting simulators resets device state.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'python-virtualenv',
    title: (ctx) => `Python ${ctx.name} (${getProjectName(ctx.normalizedPath)})`,
    category: 'dev_tools',
    safetyLevel: 'review',
    matches: (ctx) =>
      (ctx.name === '.venv' || ctx.name === 'venv') &&
      !ctx.normalizedPath.includes('/node_modules/') &&
      ctx.size >= 5 * 1024 * 1024,
    reason: 'Project Python virtual environment and installed packages.',
    description: 'Python virtual environment (.venv / venv).',
    cleanupImpact: 'Recreate with `uv sync` or `pip install -r requirements.txt`.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'git-worktrees',
    title: (ctx) => `Git worktrees (${getProjectName(ctx.normalizedPath)})`,
    category: 'code_projects',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.name === 'worktrees' && ctx.normalizedPath.endsWith('/.git/worktrees'),
    reason: 'Linked git worktree metadata from parallel branches.',
    description: 'Git worktree metadata (.git/worktrees).',
    cleanupImpact:
      'Make sure linked worktrees have no uncommitted changes before running `git worktree prune`.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'git worktree prune',
    stopDescendingOnMatch: true,
  },
];

function getProjectName(normalizedPath: string): string {
  const parts = normalizedPath.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2] || parts[parts.length - 1] || 'project';
  }
  return parts[parts.length - 1] || 'root';
}
