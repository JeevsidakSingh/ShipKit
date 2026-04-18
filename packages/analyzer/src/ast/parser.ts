import { parse as tsParse, TSESTree } from '@typescript-eslint/typescript-estree';

/** Supported source file extensions for AST parsing */
const JSX_EXTENSIONS = new Set(['.tsx', '.jsx']);

/**
 * Parses a TypeScript or JavaScript source file into an AST.
 * Enables JSX for .tsx and .jsx files. Returns null on parse errors (log + skip).
 * @param filePath - File path used to determine JSX mode
 * @param source - Raw source code string
 * @returns Parsed AST program node, or null if parsing failed
 */
export function parseSource(
  filePath: string,
  source: string
): TSESTree.Program | null {
  const ext = filePath.slice(filePath.lastIndexOf('.'));
  const jsx = JSX_EXTENSIONS.has(ext);

  try {
    return tsParse(source, {
      jsx,
      loc: true,
      range: true,
      tolerant: true,
    });
  } catch (err) {
    // Gracefully skip unparseable files — never crash the scan
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[analyzer/ast] parse error in ${filePath}: ${msg}`);
    return null;
  }
}
