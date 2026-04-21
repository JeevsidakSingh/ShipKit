import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const FALLBACK_STATS = {
  scansCount: 1240,
  issuesCount: 8491,
  fixesCount: 412,
};

/**
 * GET /api/stats — returns aggregate platform stats: total scans, issues, and fixes applied.
 * Falls back to hardcoded values if Supabase is unavailable, so the landing page always renders.
 * @returns 200 with { scansCount, issuesCount, fixesCount }
 */
export async function GET(): Promise<NextResponse> {
  try {
    const supabase = createSupabaseServerClient();

    const [scansResult, issuesResult, fixesResult] = await Promise.all([
      supabase.from('scans').select('*', { count: 'exact', head: true }),
      supabase.from('issues').select('*', { count: 'exact', head: true }),
      supabase
        .from('fixes')
        .select('*', { count: 'exact', head: true })
        .not('applied_at', 'is', null),
    ]);

    if (scansResult.error || issuesResult.error || fixesResult.error) {
      return NextResponse.json(FALLBACK_STATS);
    }

    return NextResponse.json({
      scansCount: scansResult.count ?? 0,
      issuesCount: issuesResult.count ?? 0,
      fixesCount: fixesResult.count ?? 0,
    });
  } catch {
    return NextResponse.json(FALLBACK_STATS);
  }
}
