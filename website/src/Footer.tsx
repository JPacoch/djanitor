import {
  ArrowUpRight,
  Check,
  Copy,
  GitCommitHorizontal,
  Globe,
  Moon,
  Sun,
  Tag,
} from 'lucide-react';
import { useState } from 'react';
import { DjanitorLogo } from '../../src/components/DjanitorLogo';
import type { GitHubBuildInfo } from './useGitHubInfo';

interface FooterProps {
  isDark: boolean;
  onToggleTheme: () => void;
  ghInfo: GitHubBuildInfo;
}

const REPO_URL = __BUILD_INFO__.repoUrl;

function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function Footer({ isDark, onToggleTheme, ghInfo }: FooterProps) {
  const [copiedClone, setCopiedClone] = useState(false);

  const copyCloneCommand = async () => {
    const cmd = `git clone ${REPO_URL}.git`;
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // Clipboard may be unavailable.
    }
    setCopiedClone(true);
    setTimeout(() => setCopiedClone(false), 1800);
  };

  const formattedBuildDate = formatShortDate(ghInfo.commitDate);

  return (
    <footer className="relative mt-24 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="max-w-[1200px] mx-auto px-6 sm:px-8 pt-12 pb-10 relative z-10">
        {/* Build telemetry strip */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="font-medium text-[var(--text-primary)]">
              {ghInfo.isLive ? 'GitHub live build' : 'Latest build'}
            </span>

            <span className="text-[var(--border-strong)]" aria-hidden="true">
              /
            </span>

            <a
              href={ghInfo.releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] font-mono text-[11px] transition-colors duration-150"
            >
              <Tag className="w-3 h-3 text-[var(--text-tertiary)]" strokeWidth={1.75} />
              {ghInfo.releaseTag}
            </a>

            <a
              href={ghInfo.commitUrl}
              target="_blank"
              rel="noreferrer"
              title={`Commit ${ghInfo.commitSha}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] font-mono text-[11px] tabular-nums transition-colors duration-150"
            >
              <GitCommitHorizontal
                className="w-3.5 h-3.5 text-[var(--text-tertiary)]"
                strokeWidth={1.75}
              />
              {ghInfo.commitShort}
            </a>

            {formattedBuildDate && (
              <span className="hidden md:inline text-[11px] text-[var(--text-tertiary)] tabular-nums">
                Updated {formattedBuildDate}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={copyCloneCommand}
            className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span className="relative w-3 h-3 shrink-0">
              <Copy
                className={`w-3 h-3 absolute inset-0 icon-swap-item ${
                  copiedClone ? 'icon-swap-hidden' : 'icon-swap-visible'
                }`}
                strokeWidth={1.75}
              />
              <Check
                className={`w-3 h-3 absolute inset-0 text-[var(--safe-text)] icon-swap-item ${
                  copiedClone ? 'icon-swap-visible' : 'icon-swap-hidden'
                }`}
                strokeWidth={2}
              />
            </span>
            <span>{copiedClone ? 'Copied git clone' : 'git clone JPacoch/djanitor'}</span>
          </button>
        </div>

        {/* Main footer columns */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <a
              href="#top"
              aria-label="djanitor home"
              className="inline-flex items-center text-[var(--text-primary)]"
            >
              <DjanitorLogo className="h-[22px] w-auto block" />
            </a>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-sm">
              Local disk space analyser with a parallel Rust scanner, interactive treemap, and
              reviewable cleanup scripts. No cloud uploads, no silent deletions.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
              <a
                href="https://jakubpacocha.com"
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium"
              >
                <Globe className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
                jakubpacocha.com
                <ArrowUpRight className="w-3 h-3 text-[var(--text-tertiary)]" strokeWidth={1.75} />
              </a>

              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium"
              >
                GitHub
                <ArrowUpRight className="w-3 h-3 text-[var(--text-tertiary)]" strokeWidth={1.75} />
              </a>
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
            <div className="space-y-2.5">
              <h2 className="font-semibold text-[var(--text-primary)]">Product</h2>
              <ul className="space-y-2 text-[var(--text-secondary)]">
                <li>
                  <a href="#demo" className="hover:text-[var(--text-primary)] transition-colors">
                    Live demo
                  </a>
                </li>
                <li>
                  <a
                    href="#architecture"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Architecture
                  </a>
                </li>
                <li>
                  <a href="#start" className="hover:text-[var(--text-primary)] transition-colors">
                    Quick start
                  </a>
                </li>
                <li>
                  <a
                    href={`${REPO_URL}/blob/main/CHANGELOG.md`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Changelog
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-semibold text-[var(--text-primary)]">Open source</h2>
              <ul className="space-y-2 text-[var(--text-secondary)]">
                <li>
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Repository
                  </a>
                </li>
                <li>
                  <a
                    href={ghInfo.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Releases
                  </a>
                </li>
                <li>
                  <a
                    href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Contributing
                  </a>
                </li>
                <li>
                  <a
                    href={`${REPO_URL}/issues/new/choose`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Report an issue
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-semibold text-[var(--text-primary)]">Contact</h2>
              <ul className="space-y-2 text-[var(--text-secondary)]">
                <li>
                  <a
                    href="https://jakubpacocha.com"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Jakub Pacocha
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/JPacoch"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    github.com/JPacoch
                  </a>
                </li>
                <li>
                  <a
                    href={`${REPO_URL}/blob/main/SECURITY.md`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Security policy
                  </a>
                </li>
                <li>
                  <a
                    href={`${REPO_URL}/blob/main/LICENSE`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    MIT License
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom colophon */}
        <div className="mt-10 pt-6 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-tertiary)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>© {new Date().getFullYear()} Jakub Pacocha</span>
            <span aria-hidden="true">/</span>
            <span>MIT License</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5" strokeWidth={1.75} />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
                Dark
              </>
            )}
          </button>
        </div>
      </div>

      {/* Subtle architectural watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none max-w-[1200px] mx-auto px-6 sm:px-8 -mb-5 overflow-hidden text-[var(--text-primary)] opacity-[0.035] dark:opacity-[0.045]"
      >
        <DjanitorLogo className="w-full h-auto max-h-32" />
      </div>
    </footer>
  );
}
