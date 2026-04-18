import type { StaticFinding } from '@shipkit/types';
import { TSESTree } from '@typescript-eslint/typescript-estree';
import { parseSource } from '../parser.js';
import { walkAST, isInsideTryCatch } from '../visitor.js';

/**
 * Detects unhandled promise rejections in a source file.
 * Flags: promise.then() without a chained .catch(), and await outside try/catch.
 * @param filePath - Relative path to the source file
 * @param source - Raw source code string
 * @returns Array of StaticFinding entries for each unhandled rejection pattern
 */
export function checkUnhandledRejections(filePath: string, source: string): StaticFinding[] {
  const ast = parseSource(filePath, source);
  if (!ast) return [];

  const findings: StaticFinding[] = [];
  const sourceLines = source.split('\n');

  walkAST(ast, (node, parent) => {
    // Pattern 1: .then() without a trailing .catch()
    // The AST for `p.then(fn).catch(fn)` wraps our thenCall as the object of a .catch() member.
    // We check: is our node a .then() CallExpression whose parent is NOT a .catch() member call?
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'MemberExpression' &&
      node.callee.property.type === 'Identifier' &&
      node.callee.property.name === 'then'
    ) {
      // Parent check: parent is a MemberExpression object whose property is 'catch' or 'finally'
      const parentIsCatchCall = isObjectOfCatchCall(node, parent);
      if (!parentIsCatchCall) {
        const line = node.loc?.start.line ?? 1;
        findings.push({
          ruleId: 'unhandled-promise',
          severity: 'medium',
          category: 'errors',
          file: filePath,
          line,
          message: `Promise .then() at line ${line} has no .catch() — unhandled rejection`,
          snippet: sourceLines.slice(Math.max(0, line - 2), line + 1).join('\n').slice(0, 800),
          source: 'static',
        });
      }
    }

    // Pattern 2: await expression outside a try/catch block
    if (node.type === 'AwaitExpression' && !isInsideTryCatch(node, ast)) {
      const line = node.loc?.start.line ?? 1;
      findings.push({
        ruleId: 'unguarded-await',
        severity: 'medium',
        category: 'errors',
        file: filePath,
        line,
        message: `await at line ${line} is not inside a try/catch — unhandled rejection`,
        snippet: sourceLines.slice(Math.max(0, line - 2), line + 1).join('\n').slice(0, 800),
        source: 'static',
      });
    }
  });

  return findings;
}

/**
 * Returns true if thenCall is the object of a member expression whose property is 'catch' or
 * 'finally', and that member expression is itself called (i.e. `.then(fn).catch(fn)`).
 * @param thenCall - The .then() CallExpression node
 * @param parent - The parent node of thenCall in the AST
 */
function isObjectOfCatchCall(
  thenCall: TSESTree.CallExpression,
  parent: TSESTree.Node | null
): boolean {
  if (!parent) return false;

  // p.then(fn).catch(fn)  →  thenCall is the object of a MemberExpression with property 'catch'
  // and that MemberExpression is the callee of an outer CallExpression.
  if (
    parent.type === 'MemberExpression' &&
    parent.object === thenCall &&
    parent.property.type === 'Identifier' &&
    (parent.property.name === 'catch' || parent.property.name === 'finally')
  ) {
    return true;
  }

  return false;
}
