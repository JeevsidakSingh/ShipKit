import fs from 'fs';
import path from 'path';

export type FrameworkType = 'nextjs-app' | 'nextjs-pages' | 'react-vite' | 'express' | 'sveltekit' | 'unknown';

/**
 * Detects the frontend/backend framework used in a repository.
 * Uses package.json dependencies + file-system heuristics.
 * @param repoPath - Absolute path to the repository root.
 * @returns The detected FrameworkType.
 */
export function detectFramework(repoPath: string): FrameworkType {
  const pkgPath = path.join(repoPath, 'package.json');
  if (!fs.existsSync(pkgPath)) return 'unknown';

  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as Record<string, unknown>;
  } catch {
    return 'unknown';
  }

  const deps: Record<string, string> = {
    ...((pkg['dependencies'] as Record<string, string> | undefined) ?? {}),
    ...((pkg['devDependencies'] as Record<string, string> | undefined) ?? {}),
  };

  if ('next' in deps) {
    const hasAppDir =
      fs.existsSync(path.join(repoPath, 'app', 'layout.tsx')) ||
      fs.existsSync(path.join(repoPath, 'app', 'layout.ts')) ||
      fs.existsSync(path.join(repoPath, 'app', 'layout.jsx')) ||
      fs.existsSync(path.join(repoPath, 'src', 'app', 'layout.tsx')) ||
      fs.existsSync(path.join(repoPath, 'src', 'app', 'layout.ts')) ||
      fs.existsSync(path.join(repoPath, 'src', 'app', 'layout.jsx'));
    return hasAppDir ? 'nextjs-app' : 'nextjs-pages';
  }

  if ('vite' in deps && 'react' in deps) return 'react-vite';
  if ('express' in deps) return 'express';
  if ('@sveltejs/kit' in deps) return 'sveltekit';

  return 'unknown';
}
