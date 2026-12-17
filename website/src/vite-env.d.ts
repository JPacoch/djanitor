/// <reference types="vite/client" />

interface BuildInfo {
  releaseTag: string;
  commitSha: string;
  commitShort: string;
  branch: string;
  builtAt: string;
  repoUrl: string;
}

declare const __BUILD_INFO__: BuildInfo;
