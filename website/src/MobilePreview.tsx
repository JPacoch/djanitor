import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { DjanitorLogo } from '../../src/components/DjanitorLogo';

type MobileScreen = 'treemap' | 'cleanup' | 'script';

export function MobilePreview() {
  const [screen, setScreen] = useState<MobileScreen>('treemap');

  return (
    <div className="surface-card rounded-2xl overflow-hidden">
      {/* Compact window header + screen switcher */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <DjanitorLogo className="h-4 w-auto block" />
          <span className="text-[11px] text-[var(--text-tertiary)]">Preview</span>
        </div>

        <div
          role="tablist"
          aria-label="App preview screens"
          className="inline-flex items-center bg-[var(--bg-surface)] p-0.5 rounded-lg border border-[var(--border-subtle)] text-[11px]"
        >
          {(
            [
              ['treemap', 'Treemap'],
              ['cleanup', 'Cleanup'],
              ['script', 'Script'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={screen === id}
              onClick={() => setScreen(id)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors duration-150 cursor-pointer ${
                screen === id
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Consistent height preview canvas */}
      <div className="p-4 bg-[var(--bg-canvas)] min-h-[360px] flex flex-col justify-between gap-4">
        {screen === 'treemap' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="surface-card rounded-xl p-3">
                <div className="text-[11px] font-bold text-[var(--text-primary)]">
                  Free after cleanup
                </div>
                <div className="mt-1.5 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                  112.0 GB
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden flex">
                  <div className="h-full w-[58%] bg-[var(--text-primary)]/70" />
                  <div className="h-full w-[16%] bg-[var(--safe-solid)]" />
                </div>
              </div>

              <div className="surface-card rounded-xl p-3">
                <div className="text-[11px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--safe-solid)]" />
                  Safe to remove
                </div>
                <div className="mt-1.5 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                  17.4 GB
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div className="h-full w-[42%] rounded-full bg-[var(--safe-solid)]" />
                </div>
              </div>
            </div>

            {/* Clean vector treemap screenshot */}
            <div className="surface-card rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
                <span className="font-mono text-[var(--text-primary)] font-medium">~</span>
                <span className="tabular-nums">88.4 GB / 314,820 items</span>
              </div>

              <div className="grid grid-cols-12 gap-1.5 h-[196px]">
                <div
                  style={{
                    backgroundColor: 'var(--tile-code-bg)',
                    borderColor: 'var(--tile-code-border)',
                    color: 'var(--tile-code-text)',
                  }}
                  className="col-span-7 rounded-lg border p-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium">
                    <span>projects</span>
                    <span className="tabular-nums opacity-80">24.3 GB</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mt-2 flex-1">
                    <div
                      style={{
                        backgroundColor: 'var(--tile-safe-selected-bg)',
                        borderColor: 'var(--tile-safe-border)',
                      }}
                      className="rounded-md border p-1.5 flex flex-col justify-between text-[10px]"
                    >
                      <span className="font-medium truncate">target</span>
                      <span className="tabular-nums opacity-80">7.8 GB</span>
                    </div>
                    <div
                      style={{
                        backgroundColor: 'var(--tile-code-bg)',
                        borderColor: 'var(--tile-code-border)',
                      }}
                      className="rounded-md border p-1.5 flex flex-col justify-between text-[10px]"
                    >
                      <span className="font-medium truncate">node_modules</span>
                      <span className="tabular-nums opacity-80">5.6 GB</span>
                    </div>
                  </div>
                </div>

                <div className="col-span-5 grid grid-rows-3 gap-1.5">
                  <div
                    style={{
                      backgroundColor: 'var(--tile-media-bg)',
                      borderColor: 'var(--tile-media-border)',
                      color: 'var(--tile-media-text)',
                    }}
                    className="rounded-lg border p-2 flex items-center justify-between text-[10px] font-medium"
                  >
                    <span>Documents</span>
                    <span className="tabular-nums">18.6 GB</span>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--tile-ai-bg)',
                      borderColor: 'var(--tile-ai-border)',
                      color: 'var(--tile-ai-text)',
                    }}
                    className="rounded-lg border p-2 flex items-center justify-between text-[10px] font-medium"
                  >
                    <span>.ollama</span>
                    <span className="tabular-nums">14.8 GB</span>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--tile-cache-bg)',
                      borderColor: 'var(--tile-cache-border)',
                      color: 'var(--tile-cache-text)',
                    }}
                    className="rounded-lg border p-2 flex items-center justify-between text-[10px] font-medium"
                  >
                    <span>.cache</span>
                    <span className="tabular-nums">10.2 GB</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {screen === 'cleanup' && (
          <div className="surface-card rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs pb-1 border-b border-[var(--border-subtle)]">
              <span className="font-semibold text-[var(--text-primary)]">Cleanup categories</span>
              <span className="text-[var(--text-tertiary)] tabular-nums">10 items</span>
            </div>

            {[
              { name: 'Code projects', dot: 'bg-emerald-500', meta: '1 safe / 2 review', size: '15.8 GB', checked: false },
              { name: 'Package caches', dot: 'bg-blue-500', meta: '4 safe / 4/4 selected', size: '15.0 GB', checked: true },
              { name: 'AI models', dot: 'bg-fuchsia-500', meta: '1 review', size: '14.8 GB', checked: false },
              { name: 'Mobile SDKs', dot: 'bg-cyan-500', meta: '1 review', size: '9.2 GB', checked: false },
              { name: 'Dev tools', dot: 'bg-violet-500', meta: '1 review', size: '4.1 GB', checked: false },
            ].map((row) => (
              <div
                key={row.name}
                className="px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/35 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                      row.checked
                        ? 'bg-[var(--safe-solid)] border-[var(--safe-solid)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                      <span className="truncate">{row.name}</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-tertiary)]">{row.meta}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                  {row.size}
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {screen === 'script' && (
          <div className="surface-card rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">djanitor-cleanup.sh</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-medium tabular-nums">
                ~17.4 GB
              </span>
            </div>
            <div className="rounded-xl bg-zinc-950 text-zinc-100 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto border border-white/10">
              <pre className="whitespace-pre">{`#!/usr/bin/env bash
set -euo pipefail

read -r -p "Remove 5 items (~17.4 GB)? [y/N] " ok
[[ "$ok" =~ ^[Yy]$ ]] || exit 0

rm -rf -- '/home/dev/.cache/uv'
rm -rf -- '/home/dev/.bun/install/cache'
rm -rf -- '/home/dev/.cargo/registry/cache'
rm -rf -- '/home/dev/.npm'
rm -rf -- '/home/dev/projects/studio-web/.next'`}</pre>
            </div>
            <p className="text-[11px] text-[var(--text-tertiary)]">
              Single-quoted paths, symlink checks, and confirmation prompt before deletion.
            </p>
          </div>
        )}


      </div>
    </div>
  );
}
