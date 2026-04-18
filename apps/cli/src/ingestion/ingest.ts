import * as fs from 'fs';
import * as path from 'path';

const GITHUB_URL_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\.git)?(\/?)?$/i;
const MAX_REPO_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB
const CLONE_TIMEOUT_MS = 30_000; // 30 s

/**
 * Codes that the CLI uses to produce user-facing error messages.
 */
export type IngestionErrorCode = 'invalid-url' | 'too-large' | 'timeout' | 'clone-failed';

export class IngestionError extends Error {
  constructor(
    message: string,
    public readonly code: IngestionErrorCode,
  ) {
    super(message);
    this.name = 'IngestionError';
  }
}

/**
 * Returns true when `url` matches https://github.com/owner/repo.
 * @param url - String to validate.
 */
export function isGitHubUrl(url: string): boolean {
  return GITHUB_URL_RE.test(url);
}

/**
 * Recursively sums file sizes under `dir` (bytes).
 * @param dir - Absolute directory path.
 */
export function getDirSizeBytes(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += getDirSizeBytes(full);
    } else {
      try {
        total += fs.statSync(full).size;
      } catch {
        // skip unreadable entries
      }
    }
  }
  return total;
}

/**
 * Clones `repoUrl` and rejects with an `IngestionError` if the operation
 * takes longer than `timeoutMs`.
 * @param cloneRepo - The clone function to race against the timeout.
 * @param repoUrl - Full HTTPS GitHub URL.
 * @param token - Optional GitHub token for private repos.
 * @param timeoutMs - Maximum wait time in milliseconds (default: 30 000).
 */
export async function cloneWithTimeout(
  cloneRepo: (url: string, token?: string) => Promise<string>,
  repoUrl: string,
  token?: string,
  timeoutMs = CLONE_TIMEOUT_MS,
): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new IngestionError('Clone timed out after 30s. The repository may be too large or unreachable.', 'timeout')),
      timeoutMs,
    );
  });

  try {
    const repoPath = await Promise.race([cloneRepo(repoUrl, token), timeoutPromise]);
    return repoPath;
  } finally {
    clearTimeout(timer);
  }
}
