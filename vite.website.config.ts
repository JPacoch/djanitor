import { execSync } from 'node:child_process';
import * as path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

function runGit(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function getBuildInfo() {
  const commitSha =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    runGit('git rev-parse HEAD') ||
    'unknown';

  const commitShort = commitSha !== 'unknown' ? commitSha.slice(0, 7) : 'dev';

  const exactTag =
    process.env.VERCEL_GIT_COMMIT_REF?.startsWith('v')
      ? process.env.VERCEL_GIT_COMMIT_REF
      : runGit('git describe --tags --exact-match') || runGit('git describe --tags --abbrev=0');

  const releaseTag = exactTag || 'v0.1';
  const branch =
    process.env.VERCEL_GIT_COMMIT_REF ||
    process.env.GITHUB_REF_NAME ||
    runGit('git rev-parse --abbrev-ref HEAD') ||
    'main';

  return {
    releaseTag,
    commitSha,
    commitShort,
    branch,
    builtAt: new Date().toISOString(),
    repoUrl: 'https://github.com/JPacoch/djanitor',
  };
}

export default defineConfig({
  root: path.resolve(import.meta.dirname, 'website'),
  publicDir: path.resolve(import.meta.dirname, 'website/public'),
  plugins: [react(), tailwindcss()],
  define: {
    __BUILD_INFO__: JSON.stringify(getBuildInfo()),
  },
  server: {
    port: Number(process.env.SITE_PORT || 4321),
    strictPort: false,
  },
  preview: {
    port: Number(process.env.SITE_PORT || 4321),
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist-website'),
    emptyOutDir: true,
  },
});
