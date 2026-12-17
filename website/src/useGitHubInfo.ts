import { useEffect, useState } from 'react';

export interface GitHubBuildInfo {
  releaseTag: string;
  releaseUrl: string;
  commitSha: string;
  commitShort: string;
  commitUrl: string;
  commitDate: string | null;
  isLive: boolean;
}

const REPO_URL = __BUILD_INFO__.repoUrl;
const CACHE_KEY = 'djanitor_gh_meta_v1';
const CACHE_TTL_MS = 5 * 60 * 1000;

function getInitialInfo(): GitHubBuildInfo {
  const buildFallback: GitHubBuildInfo = {
    releaseTag: __BUILD_INFO__.releaseTag,
    releaseUrl: `${REPO_URL}/releases`,
    commitSha: __BUILD_INFO__.commitSha,
    commitShort: __BUILD_INFO__.commitShort,
    commitUrl:
      __BUILD_INFO__.commitSha !== 'unknown'
        ? `${REPO_URL}/commit/${__BUILD_INFO__.commitSha}`
        : REPO_URL,
    commitDate: __BUILD_INFO__.builtAt,
    isLive: false,
  };

  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return buildFallback;
    const parsed = JSON.parse(raw) as { savedAt: number; data: GitHubBuildInfo };
    if (Date.now() - parsed.savedAt < CACHE_TTL_MS && parsed.data?.commitShort) {
      return parsed.data;
    }
  } catch {
    // Ignore storage errors.
  }

  return buildFallback;
}

export function useGitHubInfo(): GitHubBuildInfo {
  const [info, setInfo] = useState<GitHubBuildInfo>(getInitialInfo);

  useEffect(() => {
    let active = true;

    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { savedAt: number };
        if (Date.now() - parsed.savedAt < CACHE_TTL_MS) {
          return;
        }
      }
    } catch {
      // Proceed with fetch.
    }

    async function hydrate() {
      const headers = { Accept: 'application/vnd.github+json' };

      const [relRes, commitRes] = await Promise.all([
        fetch('https://api.github.com/repos/JPacoch/djanitor/releases/latest', { headers }).catch(
          () => null
        ),
        fetch('https://api.github.com/repos/JPacoch/djanitor/commits/main', { headers }).catch(
          () => null
        ),
      ]);

      if (!active) return;

      let releaseTag = __BUILD_INFO__.releaseTag;
      let releaseUrl = `${REPO_URL}/releases`;
      let gotLive = false;

      if (relRes && relRes.ok) {
        const relData = await relRes.json().catch(() => null);
        if (typeof relData?.tag_name === 'string') {
          releaseTag = relData.tag_name;
          releaseUrl = relData.html_url || `${REPO_URL}/releases/tag/${relData.tag_name}`;
          gotLive = true;
        }
      } else {
        const tagsRes = await fetch(
          'https://api.github.com/repos/JPacoch/djanitor/tags?per_page=1',
          { headers }
        ).catch(() => null);
        if (active && tagsRes && tagsRes.ok) {
          const tags = await tagsRes.json().catch(() => null);
          if (Array.isArray(tags) && typeof tags[0]?.name === 'string') {
            releaseTag = tags[0].name;
            releaseUrl = `${REPO_URL}/releases/tag/${tags[0].name}`;
            gotLive = true;
          }
        }
      }

      let commitSha = __BUILD_INFO__.commitSha;
      let commitShort = __BUILD_INFO__.commitShort;
      let commitUrl =
        commitSha !== 'unknown' ? `${REPO_URL}/commit/${commitSha}` : REPO_URL;
      let commitDate: string | null = __BUILD_INFO__.builtAt;

      if (commitRes && commitRes.ok) {
        const commitData = await commitRes.json().catch(() => null);
        if (typeof commitData?.sha === 'string') {
          commitSha = commitData.sha;
          commitShort = commitData.sha.slice(0, 7);
          commitUrl = commitData.html_url || `${REPO_URL}/commit/${commitData.sha}`;
          commitDate = commitData?.commit?.committer?.date || commitDate;
          gotLive = true;
        }
      }

      if (!active || !gotLive) return;

      const next: GitHubBuildInfo = {
        releaseTag,
        releaseUrl,
        commitSha,
        commitShort,
        commitUrl,
        commitDate,
        isLive: true,
      };
      setInfo(next);

      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data: next }));
      } catch {
        // Ignore storage errors.
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, []);

  return info;
}
