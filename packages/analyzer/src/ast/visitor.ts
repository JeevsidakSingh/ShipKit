import { TSESTree } from '@typescript-eslint/typescript-estree';

type Visitor = (node: TSESTree.Node, parent: TSESTree.Node | null) => void;

/**
 * Walks an AST depth-first, calling visitor for every node.
 * @param node - Root node to start traversal from
 * @param visitor - Callback invoked for each node with the node and its parent
 * @param parent - Parent of the current node (null for root)
 */
export function walkAST(
  node: TSESTree.Node | null | undefined,
  visitor: Visitor,
  parent: TSESTree.Node | null = null
): void {
  if (!node || typeof node !== 'object') return;

  visitor(node, parent);

  for (const key of Object.keys(node)) {
    if (key === 'parent') continue;
    const child = (node as unknown as Record<string, unknown>)[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        if (item && typeof item === 'object' && 'type' in item) {
          walkAST(item as TSESTree.Node, visitor, node);
        }
      }
    } else if (child && typeof child === 'object' && 'type' in child) {
      walkAST(child as TSESTree.Node, visitor, node);
    }
  }
}

/**
 * Returns true if the given AST subtree contains a call to any of the listed function names.
 * Matches both direct calls like `auth()` and member calls like `next.auth()`.
 * @param node - Root of the subtree to search
 * @param names - Function names to look for
 * @returns Whether any matching call expression exists in the subtree
 */
export function containsCallTo(
  node: TSESTree.Node | null | undefined,
  names: string[]
): boolean {
  if (!node) return false;
  const nameSet = new Set(names);
  let found = false;

  walkAST(node, (n) => {
    if (found) return;
    if (n.type !== 'CallExpression') return;

    const callee = n.callee;
    if (callee.type === 'Identifier' && nameSet.has(callee.name)) {
      found = true;
      return;
    }
    if (
      callee.type === 'MemberExpression' &&
      callee.property.type === 'Identifier' &&
      nameSet.has(callee.property.name)
    ) {
      found = true;
    }
  });

  return found;
}

/**
 * Returns true if the given node is nested inside a TryStatement's block.
 * Used to determine whether an await expression is protected by try/catch.
 * @param target - The node to check ancestry for
 * @param root - Root of the AST to walk from
 * @returns Whether the target node lives inside a try block
 */
export function isInsideTryCatch(
  target: TSESTree.Node,
  root: TSESTree.Node
): boolean {
  // Build parent map via a walk
  const parentMap = new Map<TSESTree.Node, TSESTree.Node | null>();

  walkAST(root, (node, parent) => {
    parentMap.set(node, parent);
  });

  let current: TSESTree.Node | null | undefined = target;
  while (current) {
    const parent = parentMap.get(current);
    if (!parent) break;
    if (parent.type === 'TryStatement' && parent.block === current) {
      return true;
    }
    current = parent;
  }
  return false;
}
