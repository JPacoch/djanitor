import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { CleanupScriptResponse, SupportedOS } from '../types';
import { formatBytes } from '../utils/format';

interface CleanupScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  scriptResponse: CleanupScriptResponse | null;
  loading: boolean;
  targetOs: SupportedOS;
  onChangeOs: (os: SupportedOS) => void;
}

export const CleanupScriptModal: React.FC<CleanupScriptModalProps> = ({
  isOpen,
  onClose,
  scriptResponse,
  loading,
  targetOs,
  onChangeOs,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'script' | 'operations'>('script');
  const [verifiedPaths, setVerifiedPaths] = useState<
    Record<string, { exists: boolean; isSymbolicLink: boolean }> | null
  >(null);
  const [verifying, setVerifying] = useState<boolean>(false);

  // Always reset to the Generated Script tab when opening the modal
  useEffect(() => {
    if (isOpen) {
      setActiveTab('script');
      setVerifiedPaths(null);
      setCopied(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!scriptResponse) return;
    try {
      await navigator.clipboard.writeText(scriptResponse.scriptContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = scriptResponse.scriptContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cleanup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center">
              <FileCode2 className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="cleanup-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Review &amp; Export Cleanup Script
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect every path and safety check before running in your terminal. Nothing is deleted automatically.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unified Navigation & Controls Bar */}
        <div className="px-6 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-wrap items-center justify-between gap-3">
          {/* Primary View Switcher: Generated Script vs Affected Paths */}
          <div
            role="tablist"
            aria-label="Cleanup script view"
            className="inline-flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/90 dark:border-slate-800 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'script'}
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab('script');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === 'script'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Generated Script ({scriptResponse?.shellName === 'powershell' ? 'PowerShell .ps1' : 'Bash .sh'})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'operations'}
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab('operations');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === 'operations'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Affected Paths ({scriptResponse?.operations.length || 0})
            </button>
          </div>

          {/* Right side: Shell Format Switcher & Summary Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTab('script');
                  if (targetOs === 'win32') {
                    onChangeOs('linux');
                  }
                }}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  targetOs !== 'win32'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Bash (.sh)
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTab('script');
                  if (targetOs !== 'win32') {
                    onChangeOs('win32');
                  }
                }}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  targetOs === 'win32'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                PowerShell (.ps1)
              </button>
            </div>

            {scriptResponse && (
              <>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-medium tabular-nums">
                  {scriptResponse.safeCount} Safe
                </span>
                {scriptResponse.reviewCount > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-medium tabular-nums">
                    {scriptResponse.reviewCount} Review
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full bg-slate-900 dark:bg-emerald-600 text-white font-semibold tabular-nums">
                  ~{formatBytes(scriptResponse.deduplicatedBytes)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Warnings Banner if Review items or deduplicated paths are present */}
        {scriptResponse && scriptResponse.warnings.length > 0 && (
          <div className="px-6 py-2.5 bg-amber-50/90 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800/80 space-y-1">
            {scriptResponse.warnings.map((warn, i) => (
              <div
                key={i}
                className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{warn}</span>
              </div>
            ))}
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40 dark:bg-slate-950/50">
          {loading || !scriptResponse ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Generating safe cleanup script...
            </div>
          ) : activeTab === 'script' ? (
            <div key="tab-script" className="space-y-4">
              <div className="rounded-xl bg-slate-900 dark:bg-[#0B0F19] text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed border border-slate-800 shadow-inner">
                <pre className="whitespace-pre">{scriptResponse.scriptContent}</pre>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-lg p-3">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Safely Quoted Literal Paths
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-1 text-[11px]">
                    All paths use strict literal quoting with zero wildcard expansion to prevent unintended deletions.
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-lg p-3">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Symlink &amp; Root Guards
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-1 text-[11px]">
                    Automatically skips symbolic links/junctions and refuses to run on root or home directories.
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-lg p-3">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    Explicit Confirmation Prompt
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-1 text-[11px]">
                    Prompts for interactive confirmation ([y/N]) in your terminal before removing any files.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div key="tab-operations" className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Showing {scriptResponse.operations.length} deduplicated cleanup target(s)
                </span>
                <button
                  type="button"
                  onClick={handleVerifyOnDisk}
                  disabled={verifying}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  {verifying ? 'Verifying paths...' : 'Verify paths exist on disk'}
                </button>
              </div>

              {scriptResponse.operations.map((op, index) => {
                const verifyInfo = verifiedPaths ? verifiedPaths[op.path] : undefined;
                return (
                  <div
                    key={op.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold flex items-center justify-center tabular-nums">
                          {index + 1}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {op.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                            op.safetyLevel === 'safe'
                              ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {op.safetyLevel === 'safe' ? 'Safe to remove' : 'Review first'}
                        </span>
                        {verifyInfo && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              verifyInfo.exists
                                ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {verifyInfo.exists ? 'Verified on disk' : 'Not found on disk'}
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatBytes(op.estimatedBytes)}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300">{op.explanation}</div>

                    <div className="bg-slate-900 dark:bg-[#0B0F19] text-slate-200 rounded-lg px-3 py-1.5 font-mono text-[11px] overflow-x-auto border border-transparent dark:border-slate-800">
                      {op.command}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Save and inspect the script, then run{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono">
              {targetOs === 'win32'
                ? 'powershell -ExecutionPolicy Bypass -File ./djanitor-cleanup.ps1'
                : 'bash ./djanitor-cleanup.sh'}
            </code>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!scriptResponse}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Save Script ({scriptResponse?.fileExtension || '.sh'})
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!scriptResponse}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white transition-colors shadow-xs cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-white" />
                  Copied to Clipboard
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Script
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
