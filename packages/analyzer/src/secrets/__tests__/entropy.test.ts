import { describe, it, expect } from 'vitest';
import { shannonEntropy, findHighEntropyStrings } from '../entropy.js';

describe('shannonEntropy', () => {
  it('returns a value > 4.5 for a high-entropy pseudo-random string', () => {
    // Base64-like random string — high character diversity
    const h = shannonEntropy('aB3xK9mP2wQ7nR1tY6sZ4vH8cD5jG0eLuFpQrSoNiWeT');
    expect(h).toBeGreaterThan(4.5);
  });

  it('returns a value < 4.5 for a normal English sentence', () => {
    const h = shannonEntropy('the quick brown fox jumps over the lazy dog');
    expect(h).toBeLessThan(4.5);
  });

  it('returns 0 for an empty string', () => {
    expect(shannonEntropy('')).toBe(0);
  });

  it('returns 0 for a single-character string (no uncertainty)', () => {
    expect(shannonEntropy('a')).toBe(0);
  });

  it('returns exactly 1.0 for a two-symbol uniform string', () => {
    // "abab" — two symbols each with probability 0.5 → H = 1.0
    expect(shannonEntropy('abab')).toBeCloseTo(1.0, 5);
  });

  it('increases with more distinct characters', () => {
    const lowDiversity = shannonEntropy('aaaaaaaaaaaaaaaaaab');
    const highDiversity = shannonEntropy('abcdefghijklmnopqr');
    expect(highDiversity).toBeGreaterThan(lowDiversity);
  });
});

describe('findHighEntropyStrings', () => {
  it('flags a high-entropy string inside a variable assignment', () => {
    // 40-char pseudo-random value well above both thresholds
    const content = `const apiSecret = 'aB3xK9mP2wQ7nR1tY6sZ4vH8cD5jG0eLuFp';`;
    const findings = findHighEntropyStrings(content, 'config.ts');
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]?.ruleId).toBe('high-entropy-string');
    expect(findings[0]?.source).toBe('static');
    expect(findings[0]?.category).toBe('secrets');
  });

  it('does not flag a very short string (< 20 chars)', () => {
    const content = `const name = 'xK9mP2wQ7nR';`;
    const findings = findHighEntropyStrings(content, 'config.ts');
    expect(findings).toHaveLength(0);
  });

  it('does not flag a long low-entropy English phrase', () => {
    const content = `const description = 'this is a perfectly normal english description sentence here';`;
    const findings = findHighEntropyStrings(content, 'config.ts');
    expect(findings).toHaveLength(0);
  });

  it('includes the correct file path in each finding', () => {
    const content = `const tok = 'aB3xK9mP2wQ7nR1tY6sZ4vH8cD5jG0eLuFpQrS';`;
    const findings = findHighEntropyStrings(content, 'src/services/auth.ts');
    for (const f of findings) {
      expect(f.file).toBe('src/services/auth.ts');
    }
  });

  it('includes the correct 1-based line number', () => {
    const content = [
      `const normal = 'hello';`,
      `const secret = 'aB3xK9mP2wQ7nR1tY6sZ4vH8cD5jG0eLuFpQrS';`,
    ].join('\n');
    const findings = findHighEntropyStrings(content, 'app.ts');
    expect(findings.length).toBeGreaterThan(0);
    // Secret is on line 2
    expect(findings[0]?.line).toBe(2);
  });

  it('returns findings with all required StaticFinding fields', () => {
    const content = `const token = 'aB3xK9mP2wQ7nR1tY6sZ4vH8cD5jG0eLuFpQrS';`;
    const findings = findHighEntropyStrings(content, 'app.ts');
    for (const f of findings) {
      expect(f.source).toBe('static');
      expect(f.category).toBe('secrets');
      expect(f.ruleId).toBe('high-entropy-string');
      expect(typeof f.line).toBe('number');
      expect(typeof f.message).toBe('string');
      expect(f.message.length).toBeGreaterThan(0);
    }
  });

  it('does not flag an empty string content', () => {
    const findings = findHighEntropyStrings('', 'empty.ts');
    expect(findings).toHaveLength(0);
  });
});
