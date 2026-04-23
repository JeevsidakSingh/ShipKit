interface DiffViewerProps {
  /** Unified diff patch string */
  patch: string;
  /** If provided, only the first N lines are rendered */
  maxLines?: number;
}

/**
 * Returns the Tailwind class for a single diff line based on its prefix.
 * Header lines (+++/---) are treated as context, not add/remove.
 * @param line The raw diff line text
 * @returns Tailwind colour class string
 */
function lineClass(line: string): string {
  if (line.startsWith('+') && !line.startsWith('+++')) {
    return 'bg-green-50 text-green-800';
  }
  if (line.startsWith('-') && !line.startsWith('---')) {
    return 'bg-red-50 text-red-800';
  }
  return 'text-slate-600';
}

/**
 * Renders a unified diff with per-line colouring and optional line count cap.
 * @param patch The diff patch string
 * @param maxLines Maximum number of lines to display
 * @returns Rendered diff viewer element
 */
export function DiffViewer({ patch, maxLines }: DiffViewerProps) {
  const allLines = patch.split('\n');
  const totalLines = allLines.length;
  const lines = maxLines !== undefined ? allLines.slice(0, maxLines) : allLines;

  return (
    <div
      className={['font-mono text-xs', totalLines > 20 ? 'max-h-80 overflow-y-auto' : ''].filter(Boolean).join(' ')}
    >
      {lines.map((line, index) => (
        <div
          key={`${index}-${line}`}
          data-testid="diff-line"
          className={`flex ${lineClass(line)}`}
        >
          <span className="w-10 shrink-0 select-none text-right text-slate-400 pr-2">
            {index + 1}
          </span>
          <span className="whitespace-pre">{line}</span>
        </div>
      ))}
    </div>
  );
}
