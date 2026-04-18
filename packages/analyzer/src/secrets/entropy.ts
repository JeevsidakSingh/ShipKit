import type { StaticFinding } from '@shipkit/types';

const ENTROPY_THRESHOLD = 4.5;
const LENGTH_THRESHOLD = 20;

/**
 * Computes the Shannon entropy (bits) of a string.
 * @param str - Input string to measure
 * @returns Entropy value in bits; 0 for empty or single-character strings
 */
export function shannonEntropy(str: string): number {
  if (str.length <= 1) return 0;
  const freq: Record<string, number> = {};
  for (const c of str) {
    freq[c] = (freq[c] ?? 0) + 1;
  }
  return Object.values(freq).reduce((sum, f) => {
    const p = f / str.length;
    return sum - p * Math.log2(p);
  }, 0);
}

// Matches the string literal value inside a variable assignment (const/let/var)
const ASSIGNMENT_RE = /(?:const|let|var)\s+\w+\s*=\s*["']([^"']{20,})["']/g;

/**
 * Scans file content for high-entropy string literals inside variable assignments.
 * Flags strings with Shannon entropy > 4.5 and length > 20 — possible hardcoded secrets.
 * @param content - Full text content of the file
 * @param filePath - Relative path used in returned findings
 * @returns Array of StaticFinding entries for each flagged string
 */
export function findHighEntropyStrings(content: string, filePath: string): StaticFinding[] {
  const findings: StaticFinding[] = [];
  const lines = content.split('\n');

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx] ?? '';
    const re = new RegExp(ASSIGNMENT_RE.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = re.exec(line)) !== null) {
      const value = match[1];
      if (
        value !== undefined &&
        value.length > LENGTH_THRESHOLD &&
        shannonEntropy(value) > ENTROPY_THRESHOLD
      ) {
        findings.push({
          ruleId: 'high-entropy-string',
          severity: 'high',
          category: 'secrets',
          file: filePath,
          line: lineIdx + 1,
          message: 'High-entropy string in variable assignment — possible hardcoded secret',
          snippet: line.slice(0, 800),
          source: 'static',
        });
      }
    }
  }

  return findings;
}
