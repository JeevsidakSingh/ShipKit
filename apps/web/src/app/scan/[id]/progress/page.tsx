'use client';

import * as React from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ScanStatusSchema, IssueSchema } from '@shipkit/types';
import { queryKeys } from '@/lib/query-keys';
import { StepTracker } from '@/components/progress/StepTracker';
import { LiveFeedPanel } from '@/components/progress/LiveFeedPanel';
import { WhileYouWait } from '@/components/progress/WhileYouWait';
import { TimeoutHandler } from '@/components/progress/TimeoutHandler';
import { Button } from '@/components/ui/button';
import type { ScanStatus } from '@shipkit/types';

/**
 * Minimal schema for the polling endpoint response.
 * The worker returns a subset of ScanResult fields while the scan is in-progress.
 */
const PollResponseSchema = z.object({
  status: ScanStatusSchema,
  repoUrl: z.string().optional(),
  issues: z.array(IssueSchema).optional().default([]),
  errorMessage: z.string().optional(),
});

type PollResponse = z.infer<typeof PollResponseSchema>;

type StepStatus = 'pending' | 'active' | 'done';

interface Step {
  label: string;
  status: StepStatus;
  detail?: string;
}

const STEP_LABELS = [
  'Cloning repository',
  'Detecting framework',
  'Running static analysis',
  'LLM security review',
  'Generating score',
];

/**
 * Derives the 5-step pipeline status from the current scan status string.
 * @param status Current scan status from the API
 * @returns Array of Step objects with appropriate statuses
 */
function deriveSteps(status: ScanStatus | undefined): Step[] {
  if (status === 'complete') {
    return STEP_LABELS.map((label) => ({ label, status: 'done' }));
  }
  if (status === 'analyzing') {
    // Steps 1–2 done, step 3 active, rest pending
    return STEP_LABELS.map((label, i) => ({
      label,
      status: i < 2 ? 'done' : i === 2 ? 'active' : 'pending',
    }));
  }
  // 'queued' or undefined: step 1 active, rest pending
  return STEP_LABELS.map((label, i) => ({
    label,
    status: i === 0 ? 'active' : 'pending',
  }));
}

/**
 * Progress page shown while a scan job is running.
 * Polls the worker API every 2 seconds and redirects to the report when complete.
 * After 90 seconds of non-complete status, shows a timeout handler.
 * @returns Full progress page layout
 */
export default function ProgressPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const scanId = params.id;

  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [isTimedOut, setIsTimedOut] = React.useState(false);

  const { data } = useQuery<PollResponse>({
    queryKey: queryKeys.scan(scanId),
    queryFn: async () => {
      const res = await fetch('/api/v1/scan/' + scanId);
      if (!res.ok) throw new Error(`Poll failed: ${res.status}`);
      const json = await res.json() as unknown;
      return PollResponseSchema.parse(json);
    },
    refetchInterval: (query) => {
      const d = query.state.data;
      if (!d) return 2000;
      if (d.status === 'complete') return false;
      if (d.status === 'failed') return false;
      return 2000;
    },
    staleTime: 0,
  });

  // Redirect to report page once scan completes
  React.useEffect(() => {
    if (data?.status === 'complete') {
      router.push('/scan/' + scanId);
    }
  }, [data?.status, scanId, router]);

  // Track elapsed time and trigger timeout after 90 seconds (self-cancelling)
  const intervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  React.useEffect(() => {
    intervalRef.current = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= 90) {
          setIsTimedOut(true);
          if (intervalRef.current) clearInterval(intervalRef.current);
        }
        return next;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const repoUrl = data?.repoUrl ?? '';
  const repoLabel = repoUrl.replace('https://', '');
  const issues = data?.issues ?? [];
  const steps = deriveSteps(data?.status);
  const isComplete = data?.status === 'complete';
  const isFailed = data?.status === 'failed';
  const showTimeout = isTimedOut && data?.status === 'analyzing';

  if (isFailed) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white">
        <div className="mx-auto max-w-2xl px-4 py-16">
          <div className="rounded-lg border border-red-800 bg-red-950/30 p-6 text-center">
            <h1 className="mb-2 text-xl font-semibold text-red-300">Scan failed</h1>
            <p className="mb-6 text-sm text-zinc-400">
              {data?.errorMessage ?? 'An unexpected error occurred during analysis.'}
            </p>
            <Button
              variant="outline"
              onClick={() => router.push('/scan')}
            >
              Try a different repo
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Scanning{repoLabel ? ` ${repoLabel}` : '…'}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">~30s avg · {elapsedSeconds}s elapsed</p>
        </div>

        {/* Step pipeline */}
        <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <StepTracker steps={steps} />
        </section>

        {/* Live feed */}
        <LiveFeedPanel issues={issues} scanId={scanId} isComplete={isComplete} />

        {/* While you wait rotating stat */}
        <WhileYouWait />

        {/* Timeout fallback */}
        {showTimeout && <TimeoutHandler scanId={scanId} />}
      </div>
    </main>
  );
}
