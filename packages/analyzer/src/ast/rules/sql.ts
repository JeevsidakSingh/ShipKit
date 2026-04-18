import type { StaticFinding } from '@shipkit/types';
import { TSESTree } from '@typescript-eslint/typescript-estree';
import { parseSource } from '../parser.js';
import { walkAST } from '../visitor.js';

/** SQL keywords that, when present in a template literal, signal a query */
const SQL_KEYWORDS = /\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)\b/i;

/** Function/method names that accept raw SQL strings */
const DB_QUERY_NAMES = new Set([
  'query',
  'execute',
  'exec',
  'raw',
  'sql',
  'run',
  'all',
  'get',
]);

/**
 * Detects template literals containing SQL keywords passed to database query functions.
 * Flags possible SQL injection where user-controlled data could be interpolated.
 * @param filePath - Relative path to the source file
 * @param source - Raw source code string
 * @returns Array of StaticFinding entries for each raw SQL pattern found
 */
export function checkRawSQL(filePath: string, source: string): StaticFinding[] {
  const ast = parseSource(filePath, source);
  if (!ast) return [];

  const findings: StaticFinding[] = [];
  const sourceLines = source.split('\n');

  walkAST(ast, (node, parent) => {
    // We're looking for TemplateLiteral nodes that:
    // 1. Have at least one expression (i.e. are interpolated: `...${x}...`)
    // 2. Contain SQL keywords in their quasi (static) parts
    // 3. Are passed as an argument to a known DB query function
    if (node.type !== 'TemplateLiteral') return;

    // Must have interpolation — a static template with no expressions is just a plain string
    if (node.expressions.length === 0) return;

    // Check if quasi parts contain SQL keywords
    const quasiText = node.quasis.map((q) => q.value.raw).join('');
    if (!SQL_KEYWORDS.test(quasiText)) return;

    // Check parent context: template must be a direct argument to a db query call
    if (!isPassedToQueryFunction(node, parent)) return;

    const line = node.loc?.start.line ?? 1;
    findings.push({
      ruleId: 'raw-sql-injection',
      severity: 'high',
      category: 'database',
      file: filePath,
      line,
      message: `Raw interpolated SQL at line ${line} — possible SQL injection`,
      snippet: sourceLines.slice(Math.max(0, line - 2), line + 1).join('\n').slice(0, 800),
      source: 'static',
    });
  });

  return findings;
}

/**
 * Returns true if the template literal node is passed as a direct argument
 * to a function whose name matches a known DB query method.
 * @param templateNode - The TemplateLiteral AST node
 * @param parent - The parent node of the template literal
 */
function isPassedToQueryFunction(
  templateNode: TSESTree.TemplateLiteral,
  parent: TSESTree.Node | null
): boolean {
  if (!parent) return false;

  // Must be an argument of a CallExpression
  if (parent.type !== 'CallExpression') return false;
  if (!parent.arguments.includes(templateNode)) return false;

  const callee = parent.callee;

  // Direct call: query`...` or query(...)
  if (callee.type === 'Identifier' && DB_QUERY_NAMES.has(callee.name)) {
    return true;
  }

  // Member call: db.query(...), pool.execute(...), client.sql(...)
  if (
    callee.type === 'MemberExpression' &&
    callee.property.type === 'Identifier' &&
    DB_QUERY_NAMES.has(callee.property.name)
  ) {
    return true;
  }

  return false;
}
