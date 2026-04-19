import type { ScanResult, Issue, GeneratedFix } from '@shipkit/types';
import { renderReportHTML } from '@shipkit/report';
import type { ScanInput } from '@shipkit/report';

/**
 * Renders a minimal unstyled HTML report, used for the --output=html flag.
 * Delegates to the shared renderReportHTML from @shipkit/report.
 * @param scan - The full scan result
 * @param issues - All issues found during analysis
 * @param fixes - Generated fix patches (if any)
 * @returns HTML document as a string
 */
export function renderHTMLReport(
  scan: ScanResult,
  issues: Issue[],
  fixes: GeneratedFix[],
): string {
  const { score: _score, issues: _issues, fixes: _fixes, ...scanInput } = scan;
  return renderReportHTML(scanInput as ScanInput, issues, fixes);
}
