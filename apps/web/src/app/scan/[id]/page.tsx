'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { ReportHeader } from '@/components/report/ReportHeader';
import { ScorePanel } from '@/components/report/ScorePanel';
import { UpgradeBanner } from '@/components/report/UpgradeBanner';
import { IssueFilterBar } from '@/components/report/IssueFilterBar';
import { IssueList } from '@/components/report/IssueList';
import { FalsePositiveModal } from '@/components/report/FalsePositiveModal';
import type { ScanResult, User, Category, Severity, Plan } from '@shipkit/types';

/** Next.js 14 App Router page props */
interface PageProps {
  params: { id: string };
}

/**
 * Fetches the scan result from the worker API and type-asserts it as ScanResult.
 * @param id Scan UUID
 * @returns Parsed ScanResult
 */
async function fetchScan(id: string): Promise<ScanResult> {
  const res = await fetch('/api/v1/scan/' + id);
  if (!res.ok) throw new Error(`Failed to load scan: ${res.status}`);
  return res.json() as Promise<ScanResult>;
}

/**
 * Fetches the authenticated user from the web API proxy.
 * Returns null on 401 or any network error (unauthenticated = free plan).
 * @returns User or null
 */
async function fetchUser(): Promise<User | null> {
  try {
    const res = await fetch('/api/user/me');
    if (!res.ok) return null;
    return res.json() as Promise<User>;
  } catch {
    return null;
  }
}

/**
 * Inner report page component that uses useSearchParams.
 * Wrapped in <Suspense> by ReportPageWrapper to satisfy Next.js 14 App Router
 * requirements for client components that read URL search params.
 *
 * @param props.params Next.js dynamic route params containing the scan id
 * @returns Full report page layout
 */
function ReportPageInner({ params }: PageProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const scanId = params.id;

  const activeSeverity = (searchParams.get('severity') as Severity | null) ?? null;
  const activeCategory = (searchParams.get('category') as Category | null) ?? null;

  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());
  const [falsePositiveIssueId, setFalsePositiveIssueId] = React.useState<string | null>(null);

  const {
    data: scan,
    isLoading: scanLoading,
    isError: scanError,
  } = useQuery<ScanResult>({
    queryKey: queryKeys.scan(scanId),
    queryFn: () => fetchScan(scanId),
    retry: 1,
  });

  const { data: user } = useQuery<User | null>({
    queryKey: queryKeys.user(),
    queryFn: fetchUser,
    retry: false,
  });

  const plan: Plan = user?.plan ?? 'free';

  /**
   * Toggles the expanded state of an issue card.
   * @param id Issue ID to toggle
   */
  function handleToggle(id: string): void {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  /**
   * Opens the false-positive modal for the given issue.
   * @param id Issue ID to flag
   */
  function handleFlagFalsePositive(id: string): void {
    setFalsePositiveIssueId(id);
  }

  /**
   * Closes the false-positive modal.
   */
  function handleCloseFalsePositive(): void {
    setFalsePositiveIssueId(null);
  }

  /**
   * Updates the active category filter. When the user clicks a category in the
   * ScorePanel we need to call router.push — instead we delegate to the
   * IssueFilterBar's URL param strategy by directly pushing to history.
   * @param cat Category string or null to clear the filter
   */
  function handleCategoryClick(cat: string | null): void {
    const params = new URLSearchParams(searchParams.toString());
    if (cat === null) {
      params.delete('category');
    } else {
      params.set('category', cat);
    }
    router.push(pathname + (params.toString() ? '?' + params.toString() : ''));
  }

  if (scanLoading) {
    return (
      <main className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="text-slate-500">Loading report…</p>
        </div>
      </main>
    );
  }

  if (scanError || !scan) {
    return (
      <main className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <h1 className="mb-2 text-xl font-semibold text-slate-800">Report not found</h1>
          <p className="text-sm text-slate-500">
            This scan may still be running or the ID is invalid.
          </p>
        </div>
      </main>
    );
  }

  if (scan.status === 'failed') {
    return (
      <main className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <h1 className="mb-2 text-xl font-semibold text-red-700">Scan failed</h1>
          <p className="text-sm text-slate-500">
            {scan.errorMessage ?? 'An unexpected error occurred during analysis.'}
          </p>
        </div>
      </main>
    );
  }

  if (scan.status !== 'complete' || !scan.score) {
    return (
      <main className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="text-slate-500">Scan is still in progress…</p>
        </div>
      </main>
    );
  }

  // Filter issues: skip false positives, then apply severity + category filters
  const filteredIssues = scan.issues.filter((issue) => {
    if (issue.is_false_positive === true) return false;
    if (activeSeverity !== null && issue.severity !== activeSeverity) return false;
    if (activeCategory !== null && issue.category !== activeCategory) return false;
    return true;
  });

  // Issues shown to user (false-positive issues are already excluded above)
  const visibleIssues = scan.issues.filter((i) => i.is_false_positive !== true);

  const fixableCount = visibleIssues.filter((i) => i.fixable).length;
  const showUpgradeBanner = plan === 'free' && fixableCount > 0;

  return (
    <main className="min-h-screen bg-gray-50">
      <ReportHeader
        repoName={scan.repoName}
        repoUrl={scan.repoUrl}
        scannedAt={scan.completedAt ?? scan.createdAt}
        score={scan.score}
        scanId={scanId}
        plan={plan}
      />

      <div className="mx-auto max-w-4xl px-4 py-6">
        {showUpgradeBanner && (
          <div className="mb-6">
            <UpgradeBanner fixCount={fixableCount} plan={plan} />
          </div>
        )}

        <ScorePanel
          score={scan.score}
          activeCategory={activeCategory}
          onCategoryClick={handleCategoryClick}
        />

        <div className="mt-6">
          <IssueFilterBar
            issues={visibleIssues}
            activeSeverity={activeSeverity}
            activeCategory={activeCategory}
          />
          <div className="mt-4">
            <IssueList
              issues={filteredIssues}
              fixes={scan.fixes}
              scanId={scanId}
              repoUrl={scan.repoUrl}
              expandedIds={expandedIds}
              onToggle={handleToggle}
              onFlagFalsePositive={handleFlagFalsePositive}
            />
          </div>
        </div>
      </div>

      <FalsePositiveModal
        issueId={falsePositiveIssueId}
        onClose={handleCloseFalsePositive}
      />
    </main>
  );
}

/**
 * Default export for the /scan/[id] route.
 * Wraps the inner page in a Suspense boundary as required by Next.js 14 App Router
 * when a client component calls useSearchParams().
 *
 * @param props Next.js page props with dynamic route params
 * @returns Suspense-wrapped report page
 */
export default function ReportPageWrapper(props: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center text-slate-500">Loading…</div>}>
      <ReportPageInner {...props} />
    </Suspense>
  );
}
