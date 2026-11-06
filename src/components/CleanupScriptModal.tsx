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
import React, { useState } from 'react';
import type { CleanupScriptResponse, SupportedOS } from '../types';
import { formatBytes } from '../utils/format';

interface CleanupScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  scriptResponse: CleanupScriptResponse | null;
  loading: boolean;
  targetOs: SupportedOS;
  dryRun: boolean;
  onChangeOptions: (os: SupportedOS, dryRun: boolean) => void;
}

export const CleanupScriptModal: React.FC<CleanupScriptModalProps> = ({
  isOpen,
  onClose,
  scriptResponse,
  loading,
  targetOs,
  dryRun,
  onChangeOptions,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'script' | 'operations'>('script');
  const [verifiedPaths, setVerifiedPaths] = useState<
    Record<string, { exists: boolean; isSymbolicLink: boolean }> | null
  >(null);
  const [verifying, setVerifying] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!scriptResponse) return;
    try {
      await navigator.clipboard.writeText(scriptResponse.scriptContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy via textarea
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
    const suffix = scriptResponse.dryRun ? '-dry-run' : '';
    a.download = `disk-cleanup${suffix}${scriptResponse.fileExtension}`;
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <FileCode2 className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="cleanup-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Review &amp; Export Cleanup Script
              </h2>
              <p className="text-xs text-slate-500">
                Inspect every path and safety check before running in your terminal. Nothing is deleted automatically.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls Bar: OS Switch, Dry-Run Toggle, Summary Badges */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Shell / OS selector */}
            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => onChangeOptions('linux', dryRun)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  targetOs !== 'win32'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bash (Linux / macOS)
              </button>
              <button
                type="button"
                onClick={() => onChangeOptions('win32', dryRun)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  targetOs === 'win32'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                PowerShell (Windows)
              </button>
            </div>

            {/* Dry-run switch */}
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={dryRun}
                onChange={(e) => onChangeOptions(targetOs, e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-slate-900"
              />
              <span>Dry-run mode (simulate only)</span>
            </label>
          </div>

          {scriptResponse && (
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium tabular-nums">
                {scriptResponse.safeCount} Safe
              </span>
              {scriptResponse.reviewCount > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium tabular-nums">
                  {scriptResponse.reviewCount} Review First
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white font-semibold tabular-nums">
                ~{formatBytes(scriptResponse.deduplicatedBytes)} reclaimable
              </span>
            </div>
          )}
        </div>

        {/* Warnings Banner if Review items or deduplicated paths are present */}
        {scriptResponse && scriptResponse.warnings.length > 0 && (
          <div className="px-6 py-2.5 bg-amber-50/90 border-b border-amber-200/80 space-y-1">
            {scriptResponse.warnings.map((warn, i) => (
              <div
                key={i}
                className="flex items-center gap-2 text-xs text-amber-800"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{warn}</span>
              </div>
            ))}
          </div>
        )}

        {/* View Tabs: Generated Script vs Step-by-Step Operations */}
        <div className="px-6 pt-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
          <div className="flex items-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('script')}
              className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'script'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Generated Script ({scriptResponse?.shellName === 'powershell' ? 'PowerShell .ps1' : 'Bash .sh'})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('operations')}
              className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'operations'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Affected Paths &amp; Explanations ({scriptResponse?.operations.length || 0})
            </button>
          </div>

          <button
            type="button"
            onClick={handleVerifyOnDisk}
            disabled={verifying || !scriptResponse}
            className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            {verifying ? 'Verifying paths...' : 'Verify paths exist on disk'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40">
          {loading || !scriptResponse ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Generating safe cleanup script...
            </div>
          ) : activeTab === 'script' ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed border border-slate-800 shadow-inner">
                <pre className="whitespace-pre">{scriptResponse.scriptContent}</pre>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-white border border-slate-200/80 rounded-lg p-3">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Safely Quoted Literal Paths
                  </div>
                  <p className="text-slate-500 mt-1 text-[11px]">
                    All paths use strict literal quoting with zero wildcard expansion to prevent unintended deletions.
                  </p>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-lg p-3">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Symlink &amp; Root Guards
                  </div>
                  <p className="text-slate-500 mt-1 text-[11px]">
                    Automatically skips symbolic links/junctions and refuses to run on root or home directories.
                  </p>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-lg p-3">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    Explicit Confirmation Required
                  </div>
                  <p className="text-slate-500 mt-1 text-[11px]">
                    Includes an interactive terminal prompt ([y/N]) and supports <code className="font-mono">--dry-run</code> inspection.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {scriptResponse.operations.map((op, index) => {
                const verifyInfo = verifiedPaths ? verifiedPaths[op.path] : undefined;
                return (
                  <div
                    key={op.id}
                    className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center tabular-nums">
                          {index + 1}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          {op.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                            op.safetyLevel === 'safe'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {op.safetyLevel === 'safe' ? 'Safe to remove' : 'Review first'}
                        </span>
                        {verifyInfo && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              verifyInfo.exists
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {verifyInfo.exists ? 'Verified on disk' : 'Not on disk (demo/cleaned)'}
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-semibold text-slate-900 tabular-nums">
                        {formatBytes(op.estimatedBytes)}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600">{op.explanation}</div>

                    <div className="bg-slate-900 text-slate-200 rounded-lg px-3 py-1.5 font-mono text-[11px] overflow-x-auto">
                      {op.command}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Save and inspect the script, then run{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono">
              {targetOs === 'win32'
                ? 'powershell -ExecutionPolicy Bypass -File ./disk-cleanup.ps1'
                : 'bash ./disk-cleanup.sh'}
            </code>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!scriptResponse}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Save Script ({scriptResponse?.fileExtension || '.sh'})
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!scriptResponse}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors shadow-xs cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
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
