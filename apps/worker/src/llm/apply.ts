import fs from 'fs';
import os from 'os';
import path from 'path';
import { execa } from 'execa';
import type { GeneratedFix } from './fix.js';

/**
 * Attempts to apply a generated fix patch to a repository using `git apply`.
 * Always runs `git apply --check` first; only applies if the check passes.
 * Never throws — returns 'failed' on any error.
 * @param repoPath - Absolute path to the repository root
 * @param fix - The GeneratedFix whose patch to apply
 * @returns 'applied' if the patch was successfully applied, 'failed' otherwise
 */
export async function applyFix(repoPath: string, fix: GeneratedFix): Promise<'applied' | 'failed'> {
  if (fix.patch === null) {
    return 'failed';
  }

  const patchFile = path.join(os.tmpdir(), `shipkit-fix-${fix.issueId}.patch`);

  try {
    fs.writeFileSync(patchFile, fix.patch, 'utf8');

    await execa('git', ['apply', '--check', patchFile], { cwd: repoPath });
    await execa('git', ['apply', patchFile], { cwd: repoPath });

    return 'applied';
  } catch {
    return 'failed';
  }
}
