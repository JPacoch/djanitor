import type { SafetyLevel, StorageCategory } from '../../types';

export interface RecommendationRuleContext {
  fullPath: string;
  normalizedPath: string; // forward-slash normalized
  relativeToHome: string; // e.g. ".bun/install/cache" or "projects/app/node_modules"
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
  // ==========================================
  // SAFE TO REMOVE — Package & Tool Caches
  // ==========================================
  {
    id: 'npm-cache',
    title: 'npm package cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.npm' ||
      ctx.relativeToHome === 'AppData/Local/npm-cache' ||
      ctx.normalizedPath.endsWith('/.npm/_cacache'),
    reason: 'Stores downloaded npm tarballs and HTTP metadata from previous package installations.',
    description: 'Global npm download cache directory (~/.npm).',
    cleanupImpact: 'Completely safe to remove. npm will automatically re-fetch packages when needed.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'npm cache clean --force',
    stopDescendingOnMatch: true,
  },
  {
    id: 'bun-install-cache',
    title: 'Bun package install cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.bun/install/cache' ||
      ctx.normalizedPath.endsWith('/.bun/install/cache'),
    reason: 'Global unpacked package cache maintained by Bun for fast installs across projects.',
    description: 'Bun global package cache (~/.bun/install/cache).',
    cleanupImpact: 'Safe to remove. Bun will re-download registry manifests and tarballs on next install.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'bun pm cache rm',
    sharedWarning: 'Shared across Bun projects on this machine; hard-linked files in existing node_modules remain intact.',
    stopDescendingOnMatch: true,
  },
  {
    id: 'uv-cache',
    title: 'uv Python package cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/uv' ||
      ctx.relativeToHome === 'Library/Caches/uv' ||
      ctx.relativeToHome === 'AppData/Local/uv/cache' ||
      ctx.normalizedPath.endsWith('/.cache/uv'),
    reason: 'Contains cached Python wheels, source distributions, and HTTP metadata managed by uv.',
    description: 'uv Astral Python resolver and wheel cache (~/.cache/uv).',
    cleanupImpact: 'Safe to remove. Cached wheels will be re-downloaded on future virtual environment builds.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'uv cache clean',
    stopDescendingOnMatch: true,
  },
  {
    id: 'pip-cache',
    title: 'pip wheel & HTTP cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/pip' ||
      ctx.relativeToHome === 'Library/Caches/pip' ||
      ctx.relativeToHome === 'AppData/Local/pip/Cache' ||
      ctx.normalizedPath.endsWith('/.cache/pip'),
    reason: 'Contains downloaded wheel archives and HTTP response cache from Python pip.',
    description: 'Standard Python pip download cache (~/.cache/pip).',
    cleanupImpact: 'Safe to delete. Does not affect installed Python packages or virtual environments.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'pip cache purge',
    stopDescendingOnMatch: true,
  },
  {
    id: 'gradle-cache',
    title: 'Gradle build & wrapper caches',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.gradle/caches' ||
      ctx.normalizedPath.endsWith('/.gradle/caches'),
    reason: 'Holds downloaded Maven/Gradle artifacts, transformed jars, and build script caches.',
    description: 'Gradle global dependency and build cache (~/.gradle/caches).',
    cleanupImpact: 'Safe to remove when no Gradle daemon is actively building. Next build will re-download required dependencies.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'cargo-registry-cache',
    title: 'Cargo crate registry cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cargo/registry/cache' ||
      ctx.normalizedPath.endsWith('/.cargo/registry/cache'),
    reason: 'Compressed .crate archives downloaded from crates.io by Rust Cargo.',
    description: 'Rust Cargo registry archive cache (~/.cargo/registry/cache).',
    cleanupImpact: 'Safe to remove without affecting installed Rust toolchains or cargo binaries.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'puppeteer-cache',
    title: 'Puppeteer browser binaries cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/puppeteer' ||
      ctx.normalizedPath.endsWith('/.cache/puppeteer') ||
      ctx.relativeToHome === '.cache/ms-playwright',
    reason: 'Contains headless Chromium/Firefox browser binaries downloaded for automation/testing.',
    description: 'Browser automation binary cache (Puppeteer / Playwright).',
    cleanupImpact: 'Safe to remove if not actively running E2E tests; run npx puppeteer browsers install to restore.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'typescript-cache',
    title: 'TypeScript & language server cache',
    category: 'package_caches',
    safetyLevel: 'safe',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/typescript' ||
      ctx.relativeToHome === 'Library/Caches/typescript' ||
      ctx.normalizedPath.endsWith('/.cache/typescript'),
    reason: 'Temporary automatic type acquisition (ATA) and language server caches created by TypeScript.',
    description: 'TypeScript global language service cache (~/.cache/typescript).',
    cleanupImpact: 'Safe to delete; IDE language servers regenerate typings automatically.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'devtools-misc-cache',
    title: (ctx) => `Developer tool cache (${ctx.name})`,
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
    reason: (ctx) =>
      `Cached parser binaries, telemetry, or transient artifacts stored under ~/.cache/${ctx.name}.`,
    description: 'Developer CLI & IDE auxiliary cache directory under ~/.cache.',
    cleanupImpact: 'Safe to remove. Re-created automatically when the tool next runs.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },

  // ==========================================
  // SAFE TO REMOVE — Project Build Outputs
  // ==========================================
  {
    id: 'nextjs-build',
    title: (ctx) => {
      const parent = getProjectName(ctx.normalizedPath);
      return `Next.js build output (${parent})`;
    },
    category: 'code_projects',
    safetyLevel: 'safe',
    matches: (ctx) => ctx.name === '.next' && !ctx.normalizedPath.includes('/node_modules/'),
    reason: 'Generated Next.js compilation bundles, webpack/turbopack cache, and static build artifacts.',
    description: 'Project-level .next build output directory.',
    cleanupImpact: 'Safe to remove. Source code is untouched; regenerate anytime with next build or next dev.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'turbo-build',
    title: (ctx) => {
      const parent = getProjectName(ctx.normalizedPath);
      return `Turbo build cache (${parent})`;
    },
    category: 'code_projects',
    safetyLevel: 'safe',
    matches: (ctx) => ctx.name === '.turbo' && !ctx.normalizedPath.includes('/node_modules/'),
    reason: 'Local Turborepo task execution logs and cached build outputs.',
    description: 'Project-level .turbo cache directory.',
    cleanupImpact: 'Safe to remove. Only affects local task replay speed on the next build.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'project-dist-build',
    title: (ctx) => {
      const parent = getProjectName(ctx.normalizedPath);
      return `Build artifacts: ${ctx.name}/ (${parent})`;
    },
    category: 'code_projects',
    safetyLevel: 'safe',
    matches: (ctx) =>
      (ctx.name === 'dist' || ctx.name === 'build') &&
      !ctx.normalizedPath.includes('/node_modules/') &&
      !ctx.normalizedPath.includes('/.bun/') &&
      !ctx.normalizedPath.includes('/.cache/') &&
      ctx.size >= 16 * 1024, // >= 16 KB
    reason: (ctx) =>
      `Compiled bundle output directory (${ctx.name}/) inside project "${getProjectName(ctx.normalizedPath)}".`,
    description: 'Compiled project distribution/build output folder.',
    cleanupImpact: 'Safe to remove for source-controlled projects; rebuild via bun run build / npm run build.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },

  // ==========================================
  // REVIEW FIRST — Shared Stores, SDKs, Models, Dependencies
  // ==========================================
  {
    id: 'pnpm-store',
    title: 'pnpm content-addressable store',
    category: 'package_caches',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === '.pnpm-store' ||
      ctx.relativeToHome === '.local/share/pnpm/store' ||
      ctx.normalizedPath.endsWith('/.pnpm-store'),
    reason: 'Centralized content-addressable store hard-linked into pnpm project node_modules.',
    description: 'Global pnpm store (~/.pnpm-store).',
    cleanupImpact: 'Prefer running `pnpm store prune` to remove only unreferenced packages rather than deleting active hard-links.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'pnpm store prune',
    sharedWarning: 'Shared across all pnpm projects on this machine.',
    stopDescendingOnMatch: true,
  },
  {
    id: 'node-modules',
    title: (ctx) => {
      const parent = getProjectName(ctx.normalizedPath);
      return `node_modules (${parent})`;
    },
    category: 'code_projects',
    safetyLevel: 'review',
    matches: (ctx) => {
      if (ctx.name !== 'node_modules') return false;
      // Only match top-level project node_modules, not nested node_modules/foo/node_modules
      const parts = ctx.normalizedPath.split('/');
      const nmCount = parts.filter((p) => p === 'node_modules').length;
      return nmCount === 1;
    },
    reason: (ctx) => {
      const isCurrentWorkspace =
        ctx.activeWorkspacePath &&
        ctx.normalizedPath.startsWith(ctx.activeWorkspacePath.replace(/\\/g, '/'));
      if (isCurrentWorkspace) {
        return 'Installed dependencies for the currently active workspace project. Review before removing.';
      }
      return `Project dependency directory in "${getProjectName(ctx.normalizedPath)}". Can consume significant space across inactive projects.`;
    },
    description: 'Local JavaScript/TypeScript project dependencies (node_modules).',
    cleanupImpact: 'Requires running `bun install` or `npm install` in the project before developing again.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'rust-target',
    title: (ctx) => {
      const parent = getProjectName(ctx.normalizedPath);
      return `Rust / Cargo target output (${parent})`;
    },
    category: 'code_projects',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.name === 'target' &&
      !ctx.normalizedPath.includes('/node_modules/') &&
      ctx.size >= 5 * 1024 * 1024,
    reason: 'Contains incremental Rust/Java compilation artifacts and debug binaries which often grow to several gigabytes.',
    description: 'Project target/ incremental build artifacts directory.',
    cleanupImpact: 'Safe if no build is running, though next `cargo build` will recompile crates from scratch.',
    cleanupMethod: 'remove_dir',
    nativeCommand: 'cargo clean',
    stopDescendingOnMatch: true,
  },
  {
    id: 'ollama-models',
    title: 'Ollama local LLM weights',
    category: 'ai_models',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === '.ollama/models' ||
      ctx.normalizedPath.endsWith('/.ollama/models'),
    reason: 'Stores multi-gigabyte quantized GGUF model blobs and manifests for local Ollama inference.',
    description: 'Local Ollama AI model repository (~/.ollama/models).',
    cleanupImpact: 'Deleting removes downloaded local LLMs; re-downloading requires significant bandwidth (`ollama pull`).',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'huggingface-cache',
    title: 'Hugging Face / PyTorch model cache',
    category: 'ai_models',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === '.cache/huggingface' ||
      ctx.relativeToHome === '.cache/torch' ||
      ctx.normalizedPath.endsWith('/.cache/huggingface') ||
      ctx.normalizedPath.endsWith('/.cache/torch'),
    reason: 'Contains local transformer checkpoints, safetensors weights, and datasets.',
    description: 'Local AI/ML model weights cache (~/.cache/huggingface or ~/.cache/torch).',
    cleanupImpact: 'Requires re-downloading large model weights if those models are still used in local scripts.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'android-sdk-emulators',
    title: (ctx) =>
      ctx.name === 'avd' ? 'Android Emulator AVD system images' : 'Android SDK & system images',
    category: 'mobile_sdks',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === 'Android/Sdk' ||
      ctx.relativeToHome === 'Library/Android/sdk' ||
      ctx.relativeToHome === 'AppData/Local/Android/Sdk' ||
      ctx.relativeToHome === '.android/avd' ||
      ctx.normalizedPath.endsWith('/Android/Sdk') ||
      ctx.normalizedPath.endsWith('/.android/avd'),
    reason: 'Contains Android platform SDKs, NDK toolchains, and virtual device (AVD) disk images.',
    description: 'Android SDK platforms and emulator virtual disks.',
    cleanupImpact: 'Review in Android Studio SDK/AVD Manager first; removing active AVDs deletes emulator state.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'xcode-derived-data',
    title: 'Xcode DerivedData & iOS Simulators',
    category: 'mobile_sdks',
    safetyLevel: 'review',
    matches: (ctx) =>
      ctx.relativeToHome === 'Library/Developer/Xcode/DerivedData' ||
      ctx.relativeToHome === 'Library/Developer/CoreSimulator/Devices' ||
      ctx.normalizedPath.endsWith('/Xcode/DerivedData'),
    reason: 'Intermediate iOS/macOS build indexes, symbols, and simulator runtime containers.',
    description: 'macOS Xcode DerivedData and simulator device storage.',
    cleanupImpact: 'DerivedData rebuilds on next Xcode compile; removing CoreSimulator devices resets simulator data.',
    cleanupMethod: 'remove_dir',
    stopDescendingOnMatch: true,
  },
  {
    id: 'python-virtualenv',
    title: (ctx) => {
      const parent = getProjectName(ctx.normalizedPath);
      return `Python virtual environment ${ctx.name} (${parent})`;
    },
    category: 'dev_tools',
    safetyLevel: 'review',
    matches: (ctx) =>
      (ctx.name === '.venv' || ctx.name === 'venv') &&
      !ctx.normalizedPath.includes('/node_modules/') &&
      ctx.size >= 5 * 1024 * 1024,
    reason: 'Isolated Python interpreter and site-packages directory for a development project.',
    description: 'Project Python virtual environment (.venv / venv).',
    cleanupImpact: 'Can be recreated from requirements.txt or pyproject.toml via `uv sync` or `pip install`.',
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
    reason: 'Linked git worktree metadata and checkout state from parallel branches.',
    description: 'Git worktree directory (.git/worktrees).',
    cleanupImpact: 'Verify no uncommitted changes exist in linked worktrees before pruning (`git worktree prune`).',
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
