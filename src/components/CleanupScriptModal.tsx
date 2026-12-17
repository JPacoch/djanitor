import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Terminal,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CleanupScriptResponse, SupportedOS } from '../types';
import { formatBytes } from '../utils/format';

interface CleanupScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  scriptResponse: CleanupScriptResponse | null;
  loading: boolean;
  targetOs: SupportedOS;
  onChangeOs: (os: SupportedOS) => void;
  disableDiskVerify?: boolean;
}

export function CleanupScriptModal({
  isOpen,
  onClose,
  scriptResponse,
  loading,
  targetOs,
  onChangeOs,
  disableDiskVerify = false,
}: CleanupScriptModalProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'script' | 'operations'>('script');
  const [verifiedPaths, setVerifiedPaths] = useState<
    Record<string, { exists: boolean; isSymbolicLink: boolean }> | null
  >(null);
  const [verifying, setVerifying] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setActiveTab('script');
    setVerifiedPaths(null);
    setCopied(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = requestAnimationFrame(() => closeButtonRef.current?.focus());

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!scriptResponse) return;
    try {
      await navigator.clipboard.writeText(scriptResponse.scriptContent);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = scriptResponse.scriptContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!scriptResponse) return;
    const blob = new Blob([scriptResponse.scriptContent], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `djanitor-cleanup${scriptResponse.fileExtension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleVerifyOnDisk = async () => {
    if (!scriptResponse) return;
    setVerifying(true);
    try {
      const paths = scriptResponse.operations.map((op) => op.path);
      const res = await fetch('/api/filesystem/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paths }),
      });
      if (res.ok) {
        const data = await res.json();
        const map: Record<string, { exists: boolean; isSymbolicLink: boolean }> = {};
        for (const item of data.results || []) {
          map[item.path] = {
            exists: item.exists,
            isSymbolicLink: item.isSymbolicLink,
          };
        }
        setVerifiedPaths(map);
      }
    } finally {
      setVerifying(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cleanup-modal-title"
      className="animate-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 dark:bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal surface-modal rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="cleanup-modal-title"
              className="text-base font-semibold text-[var(--text-primary)] tracking-tight"
            >
              Cleanup script
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Nothing is deleted here. Inspect the script and run it in your terminal when ready.
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-press inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Controls */}
        <div className="px-6 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Cleanup script view"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                setActiveTab((prev) => (prev === 'script' ? 'operations' : 'script'));
              }
            }}
            className="inline-flex items-center bg-[var(--bg-subtle)] p-0.5 rounded-[10px] text-xs"
          >
            <button
              id="tab-script"
              type="button"
              role="tab"
              aria-selected={activeTab === 'script'}
              aria-controls="panel-script"
              onClick={() => setActiveTab('script')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                activeTab === 'script'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" strokeWidth={1.75} />
              Script
            </button>

            <button
              id="tab-operations"
              type="button"
              role="tab"
              aria-selected={activeTab === 'operations'}
              aria-controls="panel-operations"
              onClick={() => setActiveTab('operations')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                activeTab === 'operations'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Paths ({scriptResponse?.operations.length || 0})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div
              role="group"
              aria-label="Shell format"
              className="inline-flex items-center bg-[var(--bg-subtle)] p-0.5 rounded-[10px]"
            >
              <button
                type="button"
                aria-pressed={targetOs !== 'win32'}
                onClick={() => {
                  if (targetOs === 'win32') onChangeOs('linux');
                }}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                  targetOs !== 'win32'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Bash
              </button>
              <button
                type="button"
                aria-pressed={targetOs === 'win32'}
                onClick={() => {
                  if (targetOs !== 'win32') onChangeOs('win32');
                }}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer ${
                  targetOs === 'win32'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                PowerShell
              </button>
            </div>

            {scriptResponse && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium tabular-nums">
                ~{formatBytes(scriptResponse.deduplicatedBytes)}
              </span>
            )}
          </div>
        </div>

        {/* Warnings */}
        {scriptResponse && scriptResponse.warnings.length > 0 && (
          <div className="px-6 py-2.5 bg-[var(--review-bg)] border-b border-[var(--review-border)] space-y-1">
            {scriptResponse.warnings.map((warn, i) => (
              <div
                key={i}
                className="flex items-center gap-2 text-xs text-[var(--review-text)]"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>{warn}</span>
              </div>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-6">
          {loading || !scriptResponse ? (
            <div className="py-16 text-center text-xs text-[var(--text-secondary)]">
              Building cleanup script…
            </div>
          ) : activeTab === 'script' ? (
            <div id="panel-script" role="tabpanel" aria-labelledby="tab-script" className="space-y-4">
              <div className="rounded-xl bg-zinc-950 text-zinc-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed border border-white/10">
                <pre className="whitespace-pre">{scriptResponse.scriptContent}</pre>
              </div>

              <p className="text-xs text-[var(--text-tertiary)] leading-relaxed">
                Paths are single-quoted with no glob expansion. Symlinks, root, and home
                directories are skipped, and the script asks for confirmation before deleting.
              </p>
            </div>
          ) : (
            <div
              id="panel-operations"
              role="tabpanel"
              aria-labelledby="tab-operations"
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {scriptResponse.operations.length}{' '}
                  {scriptResponse.operations.length === 1 ? 'target' : 'targets'}
                </span>
                {!disableDiskVerify && (
                  <button
                    type="button"
                    onClick={handleVerifyOnDisk}
                    disabled={verifying}
                    className="btn-press inline-flex items-center gap-1.5 ps-2.5 pe-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--safe-text)]" strokeWidth={1.75} />
                    {verifying ? 'Checking…' : 'Check paths on disk'}
                  </button>
                )}
              </div>

              {scriptResponse.operations.map((op, index) => {
                const verifyInfo = verifiedPaths?.[op.path];
                return (
                  <div
                    key={op.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs text-[var(--text-tertiary)] tabular-nums">
                          {index + 1}.
                        </span>
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {op.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                            op.safetyLevel === 'safe'
                              ? 'bg-[var(--safe-bg)] text-[var(--safe-text)]'
                              : 'bg-[var(--review-bg)] text-[var(--review-text)]'
                          }`}
                        >
                          {op.safetyLevel === 'safe' ? 'Safe' : 'Review'}
                        </span>
                        {verifyInfo && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                            {verifyInfo.exists ? 'On disk' : 'Missing'}
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums shrink-0">
                        {formatBytes(op.estimatedBytes)}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {op.explanation}
                    </p>

                    <div className="rounded-lg bg-zinc-950 text-zinc-200 px-3 py-1.5 font-mono text-[11px] overflow-x-auto border border-white/10">
                      {op.command}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-tertiary)]">
            Run with{' '}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)] font-mono text-[11px]">
              {targetOs === 'win32'
                ? 'powershell -ExecutionPolicy Bypass -File ./djanitor-cleanup.ps1'
                : 'bash ./djanitor-cleanup.sh'}
            </code>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!scriptResponse}
              className="btn-press inline-flex items-center gap-1.5 ps-3 pe-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              Download {scriptResponse?.fileExtension || '.sh'}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!scriptResponse}
              className="btn-press inline-flex items-center gap-1.5 ps-3.5 pe-4 py-2 rounded-xl text-xs font-medium bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] cursor-pointer disabled:opacity-40"
            >
              <span className="relative w-3.5 h-3.5 shrink-0">
                <Copy
                  className={`w-3.5 h-3.5 absolute inset-0 icon-swap-item ${
                    copied ? 'icon-swap-hidden' : 'icon-swap-visible'
                  }`}
                  strokeWidth={1.75}
                />
                <Check
                  className={`w-3.5 h-3.5 absolute inset-0 icon-swap-item ${
                    copied ? 'icon-swap-visible' : 'icon-swap-hidden'
                  }`}
                  strokeWidth={2}
                />
              </span>
              <span>{copied ? 'Copied' : 'Copy script'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
