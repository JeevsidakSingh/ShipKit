import { describe, it, expect } from 'vitest';
import { checkRawSQL } from '../sql.js';

const FILE_PATH = 'src/lib/db.ts';

describe('checkRawSQL', () => {
  it('flags a raw template literal passed to db.query()', () => {
    const source = `
const userId = req.params.id;
const result = await db.query(\`SELECT * FROM users WHERE id = \${userId}\`);
`;
    const findings = checkRawSQL(FILE_PATH, source);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]?.ruleId).toBe('raw-sql-injection');
    expect(findings[0]?.severity).toBe('high');
    expect(findings[0]?.category).toBe('database');
  });

  it('flags template literal with INSERT sql keyword', () => {
    const source = `
await pool.query(\`INSERT INTO logs (msg) VALUES ('\${userInput}')\`);
`;
    const findings = checkRawSQL(FILE_PATH, source);
    expect(findings.length).toBeGreaterThan(0);
  });

  it('does NOT flag a parameterized query with a plain string', () => {
    const source = `
const result = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
`;
    const findings = checkRawSQL(FILE_PATH, source);
    expect(findings).toHaveLength(0);
  });

  it('does NOT flag a template literal with no SQL keywords', () => {
    const source = `
const msg = \`Hello \${name}, welcome!\`;
`;
    const findings = checkRawSQL(FILE_PATH, source);
    expect(findings).toHaveLength(0);
  });

  it('does NOT flag a template literal passed to a non-query function', () => {
    const source = `
console.log(\`SELECT * FROM users WHERE id = \${userId}\`);
`;
    const findings = checkRawSQL(FILE_PATH, source);
    expect(findings).toHaveLength(0);
  });
});
