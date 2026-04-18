import { describe, it, expect } from 'vitest';
import { checkUnhandledRejections } from '../errors.js';

const FILE_PATH = 'src/lib/data.ts';

describe('checkUnhandledRejections', () => {
  it('flags promise.then() without .catch()', () => {
    const source = `
fetch('/api/users').then(res => res.json());
`;
    const findings = checkUnhandledRejections(FILE_PATH, source);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.some(f => f.ruleId === 'unhandled-promise')).toBe(true);
  });

  it('flags await outside try/catch', () => {
    const source = `
async function loadData() {
  const data = await fetch('/api/data');
  return data.json();
}
`;
    const findings = checkUnhandledRejections(FILE_PATH, source);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.some(f => f.ruleId === 'unguarded-await')).toBe(true);
  });

  it('does NOT flag promise.then().catch()', () => {
    const source = `
fetch('/api/users').then(res => res.json()).catch(err => console.error(err));
`;
    const findings = checkUnhandledRejections(FILE_PATH, source);
    expect(findings.filter(f => f.ruleId === 'unhandled-promise')).toHaveLength(0);
  });

  it('does NOT flag await inside try/catch', () => {
    const source = `
async function loadData() {
  try {
    const data = await fetch('/api/data');
    return data.json();
  } catch (err) {
    console.error(err);
    return null;
  }
}
`;
    const findings = checkUnhandledRejections(FILE_PATH, source);
    expect(findings.filter(f => f.ruleId === 'unguarded-await')).toHaveLength(0);
  });

  it('does NOT flag top-level await in a module with try/catch', () => {
    const source = `
try {
  const res = await fetch('/api/init');
  console.log(await res.json());
} catch (e) {
  console.error(e);
}
`;
    const findings = checkUnhandledRejections(FILE_PATH, source);
    expect(findings.filter(f => f.ruleId === 'unguarded-await')).toHaveLength(0);
  });
});
