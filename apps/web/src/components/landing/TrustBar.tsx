'use client';

import * as React from 'react';

/** Shape of the /api/stats response */
interface StatsData {
  scansCount: number;
  issuesCount: number;
  fixesCount: number;
}

const FALLBACK_STATS: StatsData = {
  scansCount: 1240,
  issuesCount: 8491,
  fixesCount: 412,
};

/**
 * Trust bar showing aggregate platform statistics fetched from /api/stats.
 * Falls back to static numbers while loading or on error.
 * @returns Div element with three stat metrics
 */
export function TrustBar() {
  const [stats, setStats] = React.useState<StatsData>(FALLBACK_STATS);

  React.useEffect(() => {
    fetch('/api/stats')
      .then((res) => {
        if (!res.ok) throw new Error('stats fetch failed');
        return res.json() as Promise<StatsData>;
      })
      .then((data) => setStats(data))
      .catch(() => {
        /* keep fallback */
      });
  }, []);

  const items = [
    { value: stats.scansCount, label: 'repos scanned' },
    { value: stats.issuesCount, label: 'issues found' },
    { value: stats.fixesCount, label: 'fixes applied' },
  ];

  return (
    <div className="flex flex-wrap items-center justify-center gap-4 py-6 text-sm text-muted-foreground">
      {items.map((item, i) => (
        <React.Fragment key={item.label}>
          {i > 0 && <span className="hidden sm:inline text-border select-none">|</span>}
          <span>
            <strong className="text-foreground font-semibold">
              {item.value.toLocaleString()}
            </strong>{' '}
            {item.label}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
}
