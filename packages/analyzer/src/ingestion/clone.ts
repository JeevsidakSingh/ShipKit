import simpleGit from 'simple-git';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

const EXCLUDE = new Set(['node_modules', '.git', 'dist', '.next', 'build', '.turbo']);

/**
 * Clones a GitHub repository into a deterministic temp directory.
 * Uses shallow clone (depth=1) for speed. Private repos require a GitHub token.
 * Cleans up any previous scan of the same repo before cloning.
 * @param repoUrl - Full HTTPS GitHub repository URL.
 * @param token - Optional GitHub OAuth token for private repos.
 * @returns Absolute path to the cloned (temp) directory.
 */
export async function cloneRepo(repoUrl: string, token?: string): Promise<string> {
  const repoId = Buffer.from(repoUrl).toString('base64url').slice(0, 16);
  const tmpDir = path.join(os.tmpdir(), `shipkit-${repoId}`);

  if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const git = simpleGit();
  const cloneUrl = token
    ? repoUrl.replace('https://', `https://x-access-token:${token}@`)
    : repoUrl;

  await git.clone(cloneUrl, tmpDir, ['--depth=1', '--single-branch']);

  // Remove .git — we don't need history and it saves space
  fs.rmSync(path.join(tmpDir, '.git'), { recursive: true, force: true });

  return tmpDir;
}

/**
 * Walks a cloned repository and returns all file paths relative to the repo root.
 * Excludes: node_modules, .git, dist, .next, build, .turbo.
 * @param repoPath - Absolute path to the repository root.
 * @returns Array of relative file paths (forward-slash separated on all platforms).
 */
export function buildFileTree(repoPath: string): string[] {
  const files: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (EXCLUDE.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        files.push(path.relative(repoPath, full));
      }
    }
  }

  walk(repoPath);
  return files;
}
