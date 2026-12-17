export type StorageCategory =
  | 'documents_media'
  | 'dev_tools'
  | 'code_projects'
  | 'mobile_sdks'
  | 'ai_models'
  | 'package_caches'
  | 'system_apps';

export type SafetyLevel = 'safe' | 'review';

export type SupportedOS = 'linux' | 'darwin' | 'win32';

export type ScannerEngine = 'rust' | 'bun';

export interface FileTreeNode {
  id: string;
  name: string;
  path: string;
  size: number;
  type: 'directory' | 'file' | 'aggregated';
  category: StorageCategory;
  itemCount: number;
  lastModified?: number;
  isHidden?: boolean;
  permissionDenied?: boolean;
  recommendationId?: string;
  safetyLevel?: SafetyLevel;
  children?: FileTreeNode[];
}

export interface Recommendation {
  id: string;
  ruleId: string;
  title: string;
  path: string;
  category: StorageCategory;
  safetyLevel: SafetyLevel;
  size: number;
  estimatedRecoverable: number;
  reason: string;
  description: string;
  cleanupImpact: string;
  cleanupMethod: 'remove_dir' | 'remove_contents' | 'command';
  nativeCommand?: string;
  requiresConfirmation: boolean;
  lastModified?: number;
  sharedWarning?: string;
}

export interface DiskSystemMetrics {
  totalDiskSpace: number;
  freeDiskSpace: number;
  usedDiskSpace: number;
  scannedSpace: number;
  notScannedSpace: number;
  excludedPathsCount: number;
  permissionErrorsCount: number;
}

export interface ScanProgress {
  scanId: string;
  status: 'idle' | 'scanning' | 'completed' | 'cancelled' | 'error';
  rootPath: string;
  os: SupportedOS;
  homeDir: string;
  scannedDirs: number;
  scannedFiles: number;
  scannedBytes: number;
  permissionErrors: number;
  currentPath: string;
  startedAt: number;
  completedAt?: number;
  error?: string;
}

export interface ScanResult {
  scanId: string;
  engine: ScannerEngine;
  os: SupportedOS;
  homeDir: string;
  rootPath: string;
  completedAt: number;
  durationMs: number;
  metrics: DiskSystemMetrics;
  rootNode: FileTreeNode;
  recommendations: Recommendation[];
  categoryTotals: Record<StorageCategory, number>;
}

export interface CleanupScriptRequest {
  selectedIds: string[];
  recommendations: Recommendation[];
  targetOs: SupportedOS;
  dryRun: boolean;
}

export interface CleanupOperationDetail {
  id: string;
  title: string;
  path: string;
  safetyLevel: SafetyLevel;
  estimatedBytes: number;
  command: string;
  explanation: string;
  requiresConfirmation: boolean;
}

export interface CleanupScriptResponse {
  targetOs: SupportedOS;
  shellName: 'bash' | 'powershell';
  fileExtension: '.sh' | '.ps1';
  dryRun: boolean;
  totalEstimatedBytes: number;
  deduplicatedBytes: number;
  safeCount: number;
  reviewCount: number;
  operations: CleanupOperationDetail[];
  scriptContent: string;
  warnings: string[];
}
