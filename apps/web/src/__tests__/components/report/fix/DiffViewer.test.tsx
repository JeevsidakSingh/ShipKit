import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DiffViewer } from '@/components/report/fix/DiffViewer';

const samplePatch = `--- a/src/file.ts
+++ b/src/file.ts
@@ -1,4 +1,5 @@
 import { foo } from './foo';
-const x = 1;
+const x = 2;
+const y = 3;
 export { x };`;

describe('DiffViewer', () => {
  it('lines starting with "-" (not "---") have red background class', () => {
    render(<DiffViewer patch={samplePatch} />);
    const lines = screen.getAllByTestId('diff-line');
    // "-const x = 1;" is the removed line — line index 4 (0-based)
    const removedLine = lines.find((el) => el.textContent?.includes('-const x = 1;'));
    expect(removedLine).toBeDefined();
    expect(removedLine!.className).toContain('bg-red-50');
    expect(removedLine!.className).toContain('text-red-800');
  });

  it('lines starting with "+" (not "+++") have green background class', () => {
    render(<DiffViewer patch={samplePatch} />);
    const lines = screen.getAllByTestId('diff-line');
    const addedLine = lines.find((el) => el.textContent?.includes('+const x = 2;'));
    expect(addedLine).toBeDefined();
    expect(addedLine!.className).toContain('bg-green-50');
    expect(addedLine!.className).toContain('text-green-800');
  });

  it('maxLines=3 shows only 3 lines', () => {
    render(<DiffViewer patch={samplePatch} maxLines={3} />);
    const lines = screen.getAllByTestId('diff-line');
    expect(lines).toHaveLength(3);
  });

  it('"---" header line is NOT coloured red', () => {
    render(<DiffViewer patch={samplePatch} />);
    const lines = screen.getAllByTestId('diff-line');
    const headerLine = lines.find((el) => el.textContent?.includes('--- a/src/file.ts'));
    expect(headerLine).toBeDefined();
    expect(headerLine!.className).not.toContain('bg-red-50');
  });

  it('"+++" header line is NOT coloured green', () => {
    render(<DiffViewer patch={samplePatch} />);
    const lines = screen.getAllByTestId('diff-line');
    const headerLine = lines.find((el) => el.textContent?.includes('+++ b/src/file.ts'));
    expect(headerLine).toBeDefined();
    expect(headerLine!.className).not.toContain('bg-green-50');
  });
});
