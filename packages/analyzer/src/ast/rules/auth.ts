import type { StaticFinding } from '@shipkit/types';
import { parseSource } from '../parser.js';
import { containsCallTo } from '../visitor.js';
import { TSESTree } from '@typescript-eslint/typescript-estree';

/** HTTP method names that indicate a Next.js App Router route handler */
const ROUTE_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

/** Known auth function names — presence of any of these counts as an auth check */
const AUTH_CALL_PATTERNS = [
  'getServerSession',
  'auth',
  'requireAuth',
  'verifyToken',
  'currentUser',
  'getUser',
  'validateSession',
  'withAuth',
  'protectedRoute',
  'checkAuth',
];

/**
 * Checks a Next.js App Router route file for exported HTTP handlers that lack an auth call.
 * Only runs on files whose path contains `/route.` (e.g. app/api/users/route.ts).
 * @param filePath - Relative path to the source file
 * @param source - Raw source code string
 * @returns Array of StaticFinding entries for each unprotected route handler
 */
export function checkMissingAuth(filePath: string, source: string): StaticFinding[] {
  if (!filePath.includes('/route.') && !filePath.endsWith('route.ts') && !filePath.endsWith('route.js')) {
    return [];
  }

  const ast = parseSource(filePath, source);
  if (!ast) return [];

  const findings: StaticFinding[] = [];

  for (const node of ast.body) {
    if (node.type !== 'ExportNamedDeclaration') continue;

    const decl = node.declaration;
    if (!decl) continue;

    // export async function GET(...) { ... }
    if (decl.type === 'FunctionDeclaration') {
      const fnName = decl.id?.name ?? '';
      if (!ROUTE_METHODS.has(fnName)) continue;

      const hasAuth = containsCallTo(decl.body, AUTH_CALL_PATTERNS);
      if (!hasAuth) {
        findings.push(buildFinding(filePath, fnName, decl, source));
      }
    }

    // export const GET = async (request) => { ... }
    if (decl.type === 'VariableDeclaration') {
      for (const declarator of decl.declarations) {
        if (declarator.id.type !== 'Identifier') continue;
        const fnName = declarator.id.name;
        if (!ROUTE_METHODS.has(fnName)) continue;

        const init = declarator.init;
        if (!init) continue;

        const body =
          init.type === 'ArrowFunctionExpression' || init.type === 'FunctionExpression'
            ? init.body
            : null;
        if (!body) continue;

        const hasAuth = containsCallTo(body, AUTH_CALL_PATTERNS);
        if (!hasAuth) {
          findings.push(buildFinding(filePath, fnName, declarator, source));
        }
      }
    }
  }

  return findings;
}

function buildFinding(
  filePath: string,
  fnName: string,
  node: TSESTree.Node & { loc?: TSESTree.SourceLocation; range?: [number, number] },
  source: string
): StaticFinding {
  const line = node.loc?.start.line ?? 1;
  const snippet =
    node.range ? source.slice(node.range[0], node.range[1]).slice(0, 800) : '';

  return {
    ruleId: 'missing-route-auth',
    severity: 'high',
    category: 'auth',
    file: filePath,
    line,
    message: `Route handler ${fnName} in ${filePath} has no auth check`,
    snippet,
    source: 'static',
  };
}
