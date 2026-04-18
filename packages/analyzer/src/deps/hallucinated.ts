import fs from 'fs/promises';
import type { StaticFinding } from '@shipkit/types';

const REGISTRY_BASE = 'https://registry.npmjs.org';
const TIMEOUT_MS = 3000;
const BATCH_SIZE = 10;

/**
 * Splits an array into chunks of a given size.
 * @param arr - The array to chunk.
 * @param size - Maximum chunk length.
 * @returns Array of chunks.
 */
function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

/**
 * Checks whether each dependency listed in a package.json exists on the npm registry.
 * AI coding tools occasionally invent package names that don't exist.
 * Batches 10 concurrent requests; silently skips packages that time out.
 * @param packageJsonPath - Absolute path to the package.json file to inspect.
 * @returns StaticFinding[] with severity 'critical' for each hallucinated package.
 */
export async function checkHallucinatedPackages(
  packageJsonPath: string,
): Promise<StaticFinding[]> {
  const raw = await fs.readFile(packageJsonPath, 'utf-8');
  const pkg = JSON.parse(raw) as Record<string, unknown>;

  const deps = {
    ...((pkg['dependencies'] as Record<string, string> | undefined) ?? {}),
    ...((pkg['devDependencies'] as Record<string, string> | undefined) ?? {}),
  };

  const pkgNames = Object.keys(deps);
  if (pkgNames.length === 0) return [];

  const findings: StaticFinding[] = [];
  const batches = chunk(pkgNames, BATCH_SIZE);

  for (const batch of batches) {
    await Promise.all(
      batch.map(async (pkg) => {
        try {
          const res = await fetch(`${REGISTRY_BASE}/${pkg}/latest`, {
            signal: AbortSignal.timeout(TIMEOUT_MS),
          });
          if (res.status === 404) {
            findings.push({
              ruleId: 'hallucinated-package',
              severity: 'critical',
              category: 'deps',
              message: `Package '${pkg}' does not exist on the npm registry. Remove it from package.json or replace with the correct package name.`,
              source: 'static',
            });
          }
        } catch {
          // Timeout or network error — skip silently, not a finding
        }
      }),
    );
  }

  return findings;
}
