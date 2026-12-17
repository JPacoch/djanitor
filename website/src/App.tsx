import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  FolderSearch,
  Moon,
  ShieldCheck,
  Sun,
  Terminal,
} from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { DjanitorLogo } from '../../src/components/DjanitorLogo';
import { Footer } from './Footer';
import { LiveDemo } from './LiveDemo';
import { MobilePreview } from './MobilePreview';
import { useGitHubInfo } from './useGitHubInfo';

const PREF_KEY_THEME = 'djanitor_theme';
const REPO_URL = __BUILD_INFO__.repoUrl;

type InstallTab = 'docker' | 'standalone' | 'portainer' | 'source';

const INSTALL_SNIPPETS: Record<
  InstallTab,
  { label: string; note: string; code: string }
> = {
  docker: {
    label: 'Docker',
    note: 'Pulls the prebuilt multi-arch image (amd64 + arm64) from GHCR with a read-only (:ro) host mount.',
    code: `docker run --rm -p 3000:3000 \\
  -v "$HOME:/scan:ro" \\
  -e SCAN_ROOT=/scan \\
  -e HOST_PATH_PREFIX="$HOME" \\
  ghcr.io/jpacoch/djanitor:latest`,
  },
  standalone: {
    label: 'Standalone',
    note: 'Download the Linux, macOS, or Windows archive from GitHub Releases. No Bun, Rust, or Git required.',
    code: `# Linux / macOS / WSL (or unzip on Windows & run djanitor.exe)
tar -xzf djanitor-v0.1.2-linux-x86_64.tar.gz
cd djanitor-v0.1.2-linux-x86_64
./djanitor`,
  },
  portainer: {
    label: 'Portainer',
    note: 'Paste docker-compose.yml into Portainer Stacks using the prebuilt GHCR image and set these variables.',
    code: `image: ghcr.io/jpacoch/djanitor:latest

# Stack environment variables:
SCAN_HOST_PATH=/home/youruser
DJANITOR_PORT=3000`,
  },
  source: {
    label: 'From source',
    note: 'For local development on Bun. Rust scanner build is optional; Bun fallback runs automatically.',
    code: `git clone ${REPO_URL}.git
cd djanitor
bun install && bun run build:scanner
bun dev`,
  },
};

const RECOGNIZED_RULES = [
  { label: '~/.cache/uv', status: 'safe' as const },
  { label: '~/.bun/install/cache', status: 'safe' as const },
  { label: '~/.npm', status: 'safe' as const },
  { label: '~/.cargo/registry/cache', status: 'safe' as const },
  { label: '~/.gradle/caches', status: 'safe' as const },
  { label: '.next / .turbo / dist', status: 'safe' as const },
  { label: 'node_modules', status: 'review' as const },
  { label: 'target/ (Cargo)', status: 'review' as const },
  { label: '~/.ollama/models', status: 'review' as const },
  { label: '~/.cache/huggingface', status: 'review' as const },
  { label: 'Android/Sdk & AVD', status: 'review' as const },
  { label: '.venv / Xcode DerivedData', status: 'review' as const },
];

function loadInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(PREF_KEY_THEME);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

function applyThemeWithoutTransitions(dark: boolean): void {
  const style = document.createElement('style');
  style.append(document.createTextNode('*,*::before,*::after{transition:none !important}'));
  document.head.append(style);
  document.documentElement.classList.toggle('dark', dark);
  void document.body.offsetHeight;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => style.remove());
  });
}

function RevealSection({
  id,
  ariaLabel,
  className,
  children,
}: {
  id?: string;
  ariaLabel?: string;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -64px 0px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      id={id}
      aria-label={ariaLabel}
      className={`reveal-section ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

export function WebsiteApp() {
  const [isDark, setIsDark] = useState<boolean>(loadInitialDarkMode);
  const [installTab, setInstallTab] = useState<InstallTab>('docker');
  const [copiedInstall, setCopiedInstall] = useState(false);
  const ghInfo = useGitHubInfo();

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      applyThemeWithoutTransitions(next);
      try {
        localStorage.setItem(PREF_KEY_THEME, next ? 'dark' : 'light');
      } catch {
        // Storage may be unavailable.
      }
      return next;
    });
  }, []);

  const currentInstall = INSTALL_SNIPPETS[installTab];

  const handleCopyInstall = async () => {
    try {
      await navigator.clipboard.writeText(currentInstall.code);
    } catch {
      // Clipboard may be unavailable.
    }
    setCopiedInstall(true);
    setTimeout(() => setCopiedInstall(false), 1800);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[var(--bg-header)] backdrop-blur-md border-b border-[var(--border-subtle)]">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 h-14 flex items-center justify-between gap-4">
          <a
            href="#top"
            aria-label="djanitor home"
            className="inline-flex items-center text-[var(--text-primary)] shrink-0"
          >
            <DjanitorLogo className="h-[20px] w-auto block" />
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-xs font-medium text-[var(--text-secondary)]"
          >
            <a
              href="#demo"
              className="hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              Live demo
            </a>
            <a
              href="#architecture"
              className="hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              Architecture
            </a>
            <a
              href="#start"
              className="hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              Quick start
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-press inline-flex items-center gap-1.5 ps-3 pe-2.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)]"
            >
              <span>GitHub</span>
              <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                {ghInfo.releaseTag}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-tertiary)]" strokeWidth={1.75} />
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="btn-press relative inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
            >
              <span className="relative w-4 h-4">
                <Sun
                  className={`w-4 h-4 absolute inset-0 icon-swap-item ${
                    isDark ? 'icon-swap-visible' : 'icon-swap-hidden'
                  }`}
                  strokeWidth={1.75}
                />
                <Moon
                  className={`w-4 h-4 absolute inset-0 icon-swap-item ${
                    isDark ? 'icon-swap-hidden' : 'icon-swap-visible'
                  }`}
                  strokeWidth={1.75}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-[1200px] mx-auto px-6 sm:px-8 min-h-[calc(100dvh-3.5rem)] py-14 sm:py-16 flex items-center">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-8 max-w-2xl">
              <div className="text-[var(--text-primary)]">
                <DjanitorLogo className="h-8 sm:h-10 w-auto block" />
              </div>

              <h1 className="mt-5 text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08] text-[var(--text-primary)] [text-wrap:balance]">
                See where your disk went. Clean it without guessing.
              </h1>

              <p className="mt-4 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl [text-wrap:pretty]">
                Local disk analysis powered by a parallel Rust scanner, an interactive treemap,
                and Bash or PowerShell scripts you read before deleting a single byte.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#demo"
                  className="btn-press inline-flex items-center gap-2 ps-4 pe-3.5 py-2.5 rounded-xl text-sm font-medium bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]"
                >
                  <span className="hidden md:inline">Try the live demo</span>
                  <span className="md:hidden">Preview screens</span>
                  <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
                </a>

                <a
                  href="#start"
                  className="btn-press inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)]"
                >
                  <Terminal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  Run locally
                </a>
              </div>
            </div>

            {/* Quiet editorial spec rail */}
            <dl className="lg:col-span-4 border-t lg:border-t-0 lg:border-s border-[var(--border-subtle)] pt-5 lg:pt-0 lg:ps-8 grid grid-cols-2 lg:grid-cols-1 gap-3.5 text-xs">
              <div>
                <dt className="text-[var(--text-tertiary)]">Release</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)] flex items-center gap-2">
                  <a
                    href={ghInfo.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline underline-offset-4"
                  >
                    {ghInfo.releaseTag}
                  </a>
                  <span className="text-[var(--text-tertiary)]" aria-hidden="true">
                    /
                  </span>
                  <a
                    href={ghInfo.commitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors tabular-nums"
                  >
                    {ghInfo.commitShort}
                  </a>
                </dd>
              </div>

              <div>
                <dt className="text-[var(--text-tertiary)]">Engine</dt>
                <dd className="mt-0.5 text-[var(--text-primary)] font-medium">
                  Parallel Rust scanner / Bun runtime
                </dd>
              </div>

              <div>
                <dt className="text-[var(--text-tertiary)]">Platforms</dt>
                <dd className="mt-0.5 text-[var(--text-primary)] font-medium">
                  Linux, macOS, Windows, Docker
                </dd>
              </div>

              <div>
                <dt className="text-[var(--text-tertiary)]">License</dt>
                <dd className="mt-0.5 text-[var(--text-primary)] font-medium">
                  MIT / Local-first, read-only UI
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Live Interactive Demo (Desktop) & Crisp Screen Previews (Mobile) */}
        <RevealSection
          id="demo"
          ariaLabel="Interactive live demo"
          className="scroll-mt-20 max-w-[1200px] mx-auto px-6 sm:px-8 pt-16 sm:pt-20 pb-20 border-t border-[var(--border-subtle)]"
        >
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                <span className="hidden md:inline">Live interactive demo</span>
                <span className="md:hidden">Interface preview</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                <span className="hidden md:inline">
                  Click tiles to drill into folders, expand cleanup categories, or open the generated script.
                </span>
                <span className="md:hidden">
                  Switch between the treemap, cleanup categories, and generated script views.
                </span>
              </p>
            </div>
            <span className="text-xs text-[var(--text-tertiary)]">
              Sample 512 GB developer workstation
            </span>
          </div>

          <div className="hidden md:block">
            <LiveDemo />
          </div>
          <div className="md:hidden">
            <MobilePreview />
          </div>
        </RevealSection>

        {/* Architecture & Highlights */}
        <RevealSection
          id="architecture"
          className="scroll-mt-20 max-w-[1200px] mx-auto px-6 sm:px-8 py-16 border-t border-[var(--border-subtle)]"
        >
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
              Fast scanning, explicit control.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed [text-wrap:pretty]">
              Built for developer machines where caches, build artifacts, virtual environments, and
              local AI weights quietly eat hundreds of gigabytes.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Card 1: Rust core benchmark */}
            <div className="surface-card rounded-2xl p-6 flex flex-col gap-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  <Cpu className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={1.75} />
                  Parallel Rust core
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  30x faster directory traversal
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  A zero-dependency Rust binary walks directories across all CPU threads,
                  deduplicates Unix hardlinks by inode, and streams live progress to the UI.
                </p>
              </div>

              <div className="flex-1 flex items-center">
                <div className="w-full rounded-xl bg-[var(--bg-subtle)]/70 p-4 space-y-3 text-xs">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--text-primary)]">Rust core</span>
                      <span className="font-mono font-semibold text-[var(--safe-text)] tabular-nums">
                        18.5 ms
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div className="h-full w-[6%] rounded-full bg-[var(--safe-solid)]" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">Sequential JS</span>
                      <span className="font-mono text-[var(--text-tertiary)] tabular-nums">
                        557.3 ms
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div className="h-full w-full rounded-full bg-[var(--text-tertiary)]/40" />
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--text-tertiary)] pt-0.5 tabular-nums">
                    7,468 items / 479 KB binary / 0 external crates
                  </p>
                </div>
              </div>
            </div>

            {/* Card 2: Reviewable cleanup scripts */}
            <div className="surface-card rounded-2xl p-6 flex flex-col gap-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--safe-text)]" strokeWidth={1.75} />
                  Read-only by design
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Scripts you read before running
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  The browser never deletes files. djanitor generates Bash or PowerShell scripts
                  with literal single-quoting, symlink guards, root checks, and an interactive prompt.
                </p>
              </div>

              <div className="flex-1 flex items-center">
                <div className="w-full rounded-xl bg-zinc-950 text-zinc-200 p-4 font-mono text-[11px] leading-relaxed border border-white/10 overflow-x-auto space-y-1">
                  <div className="text-zinc-500"># Quoted literal path, no globs</div>
                  <div className="text-emerald-400">cleanup_target &apos;/home/dev/.cache/uv&apos;</div>
                  <div className="text-emerald-400">cleanup_target &apos;/home/dev/.npm&apos;</div>
                  <div className="pt-1.5 text-zinc-400">
                    Remove 5 selected item(s) (~17.4 GB)? [y/N]
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Developer-aware rules */}
            <div className="surface-card rounded-2xl p-6 flex flex-col gap-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  <FolderSearch className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={1.75} />
                  Developer-aware detection
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Separates safe caches from work
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Package caches and build folders are grouped as safe to remove; dependencies,
                  SDKs, virtualenvs, and local LLMs are flagged for manual review first.
                </p>
              </div>

              <div className="flex-1 flex items-center">
                <div className="flex flex-wrap gap-1.5">
                  {RECOGNIZED_RULES.map((rule) => (
                    <span
                      key={rule.label}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--text-primary)]"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          rule.status === 'safe'
                            ? 'bg-[var(--safe-solid)]'
                            : 'bg-[var(--review-solid)]'
                        }`}
                      />
                      {rule.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* Quick Start */}
        <RevealSection
          id="start"
          className="scroll-mt-20 max-w-[1200px] mx-auto px-6 sm:px-8 py-16 border-t border-[var(--border-subtle)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                Up and running in a minute.
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Run locally with Bun on Linux, macOS, Windows, or WSL, or spin up a read-only
                Docker container. Everything stays on your machine.
              </p>

              <div
                role="tablist"
                aria-label="Installation method"
                className="pt-2 inline-flex flex-wrap items-center bg-[var(--bg-subtle)] p-1 rounded-xl text-xs"
              >
                {(['docker', 'standalone', 'portainer', 'source'] as InstallTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={installTab === tab}
                    onClick={() => {
                      setInstallTab(tab);
                      setCopiedInstall(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                      installTab === tab
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {INSTALL_SNIPPETS[tab].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="surface-card rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    {currentInstall.label}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyInstall}
                    className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium cursor-pointer"
                  >
                    <span className="relative w-3.5 h-3.5 shrink-0">
                      <Copy
                        className={`w-3.5 h-3.5 absolute inset-0 icon-swap-item ${
                          copiedInstall ? 'icon-swap-hidden' : 'icon-swap-visible'
                        }`}
                        strokeWidth={1.75}
                      />
                      <Check
                        className={`w-3.5 h-3.5 absolute inset-0 text-[var(--safe-text)] icon-swap-item ${
                          copiedInstall ? 'icon-swap-visible' : 'icon-swap-hidden'
                        }`}
                        strokeWidth={2}
                      />
                    </span>
                    <span>{copiedInstall ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {/* Fixed height so switching tabs never shifts the footer */}
                <div className="h-[156px] px-4 py-4 bg-zinc-950 text-zinc-100 font-mono text-xs leading-relaxed overflow-x-auto flex items-center">
                  <pre className="whitespace-pre">{currentInstall.code}</pre>
                </div>

                <div className="min-h-[52px] px-4 py-3 text-xs text-[var(--text-secondary)] border-t border-[var(--border-subtle)] flex items-center">
                  {currentInstall.note}
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </main>

      <Footer isDark={isDark} onToggleTheme={toggleTheme} ghInfo={ghInfo} />
    </div>
  );
}
