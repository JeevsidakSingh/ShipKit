import * as React from 'react';

interface Props {
  file: string;
  line?: number | undefined;
  repoUrl?: string | undefined;
}

/**
 * Truncates a file path to at most the last 2 path segments, prefixed with "..." if shortened.
 * @param file Full file path
 * @returns Truncated path string
 */
function truncatePath(file: string): string {
  const segments = file.split('/').filter(Boolean);
  if (file.length <= 40) return file;
  const short = segments.slice(-2).join('/');
  return `...${short}`;
}

/**
 * Displays a file path and optional line number in monospace. Links to GitHub source when repoUrl is provided.
 * @param file Relative file path within the repository
 * @param line Optional line number
 * @param repoUrl Optional GitHub repository base URL
 * @returns File location element
 */
export function FileLocation({ file, line, repoUrl }: Props) {
  const display = truncatePath(file) + (line !== undefined ? `:${line}` : '');
  const classes = 'font-mono text-xs text-slate-500';

  if (repoUrl && file) {
    const href = `${repoUrl}/blob/main/${file}${line !== undefined ? `#L${line}` : ''}`;
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {display}
      </a>
    );
  }

  return <span className={classes}>{display}</span>;
}
