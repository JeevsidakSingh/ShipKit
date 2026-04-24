import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { scanForSecrets } from '../scanner.js';
import { StaticFindingSchema } from '@shipkit/types';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

// Built dynamically so GitHub push protection doesn't flag it as a hardcoded secret
const STRIPE_SECRET = `sk_live_${'a'.repeat(32)}`;

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-secrets-test-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('scanForSecrets', () => {
  it('returns an empty array for a directory with no secrets', async () => {
    await fs.writeFile(path.join(tmpDir, 'readme.txt'), 'Hello world. No secrets here.');
    const findings = await scanForSecrets(tmpDir);
    expect(Array.isArray(findings)).toBe(true);
    expect(findings).toHaveLength(0);
  });

  it('detects a Stripe secret key embedded in a source file', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'config.ts'),
      `export const stripeKey = '${STRIPE_SECRET}';`
    );
    const findings = await scanForSecrets(tmpDir);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.some((f) => f.ruleId === 'stripe-secret-key')).toBe(true);
  });

  it('returns findings that all conform to the StaticFinding Zod schema', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'app.ts'),
      `const key = '${STRIPE_SECRET}';`
    );
    const findings = await scanForSecrets(tmpDir);
    for (const finding of findings) {
      expect(() => StaticFindingSchema.parse(finding)).not.toThrow();
    }
  });

  it('uses a relative file path (not absolute) in each finding', async () => {
    await fs.mkdir(path.join(tmpDir, 'src'), { recursive: true });
    await fs.writeFile(
      path.join(tmpDir, 'src', 'config.ts'),
      `const k = '${STRIPE_SECRET}';`
    );
    const findings = await scanForSecrets(tmpDir);
    const stripeFindings = findings.filter((f) => f.ruleId === 'stripe-secret-key');
    expect(stripeFindings.length).toBeGreaterThan(0);
    expect(stripeFindings[0]?.file).toBe('src/config.ts');
  });

  it('skips the node_modules directory entirely', async () => {
    const nmDir = path.join(tmpDir, 'node_modules', 'some-pkg');
    await fs.mkdir(nmDir, { recursive: true });
    await fs.writeFile(path.join(nmDir, 'index.js'), `const k = '${STRIPE_SECRET}';`);
    const findings = await scanForSecrets(tmpDir);
    const leaked = findings.filter((f) => f.file?.includes('node_modules'));
    expect(leaked).toHaveLength(0);
  });

  it('skips package-lock.json', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package-lock.json'),
      `{"resolved": "${STRIPE_SECRET}"}`
    );
    const findings = await scanForSecrets(tmpDir);
    expect(findings.filter((f) => f.file?.includes('package-lock.json'))).toHaveLength(0);
  });

  it('skips yarn.lock', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'yarn.lock'),
      `resolved "${STRIPE_SECRET}"`
    );
    const findings = await scanForSecrets(tmpDir);
    expect(findings.filter((f) => f.file?.includes('yarn.lock'))).toHaveLength(0);
  });

  it('skips pnpm-lock.yaml', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'pnpm-lock.yaml'),
      `resolution: {integrity: "${STRIPE_SECRET}"}`
    );
    const findings = await scanForSecrets(tmpDir);
    expect(findings.filter((f) => f.file?.includes('pnpm-lock.yaml'))).toHaveLength(0);
  });

  it('skips *.min.js files', async () => {
    await fs.writeFile(path.join(tmpDir, 'bundle.min.js'), `var k='${STRIPE_SECRET}'`);
    const findings = await scanForSecrets(tmpDir);
    expect(findings.filter((f) => f.file?.endsWith('.min.js'))).toHaveLength(0);
  });

  it('skips *.map files', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'bundle.js.map'),
      `{"mappings":"${STRIPE_SECRET}"}`
    );
    const findings = await scanForSecrets(tmpDir);
    expect(findings.filter((f) => f.file?.endsWith('.map'))).toHaveLength(0);
  });

  it('skips files larger than 200 KB', async () => {
    // Content is over 200 KB; secret appears at the very end
    const padding = 'x'.repeat(201 * 1024);
    await fs.writeFile(path.join(tmpDir, 'huge.ts'), `${padding}\nconst k = '${STRIPE_SECRET}';`);
    const findings = await scanForSecrets(tmpDir);
    expect(findings.filter((f) => f.file?.includes('huge.ts'))).toHaveLength(0);
  });

  it('scans nested subdirectories', async () => {
    await fs.mkdir(path.join(tmpDir, 'a', 'b', 'c'), { recursive: true });
    await fs.writeFile(
      path.join(tmpDir, 'a', 'b', 'c', 'deep.ts'),
      `const k = '${STRIPE_SECRET}';`
    );
    const findings = await scanForSecrets(tmpDir);
    expect(findings.some((f) => f.file?.includes('deep.ts'))).toBe(true);
  });

  it('records the 1-based line number of the finding', async () => {
    const content = ['const x = 1;', `const k = '${STRIPE_SECRET}';`, 'export default k;'].join(
      '\n'
    );
    await fs.writeFile(path.join(tmpDir, 'file.ts'), content);
    const findings = await scanForSecrets(tmpDir);
    const stripeFindings = findings.filter((f) => f.ruleId === 'stripe-secret-key');
    expect(stripeFindings.length).toBeGreaterThan(0);
    // Secret is on line 2
    expect(stripeFindings[0]?.line).toBe(2);
  });
});
