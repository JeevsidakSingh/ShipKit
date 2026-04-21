import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerEnv } from '@/lib/env';

const ScanRequestSchema = z.object({
  repoUrl: z.string().url().startsWith('https://github.com/'),
});

/**
 * POST /api/scan — validates a GitHub repo URL and forwards a scan request to the worker.
 * @param request - Incoming Next.js request with JSON body containing repoUrl
 * @returns 202 with { scanId, status, pollUrl } on success; 400/401/429/502 on error
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid request', details: ['Request body must be valid JSON'] },
      { status: 400 },
    );
  }

  const parsed = ScanRequestSchema.safeParse(body);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => i.message);
    // Differentiate between missing field and invalid GitHub URL
    const hasUrlError = parsed.error.issues.some(
      (i) => i.path.includes('repoUrl') && i.message.includes('github.com'),
    );
    if (hasUrlError) {
      return NextResponse.json(
        { error: 'repoUrl must be a valid GitHub repository URL' },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: 'Invalid request', details }, { status: 400 });
  }

  const { SHIPKIT_WORKER_URL } = getServerEnv();
  const authHeader = request.headers.get('Authorization');

  let workerResponse: Response;
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }
    workerResponse = await fetch(`${SHIPKIT_WORKER_URL}/api/v1/scan/analyze`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ repoUrl: parsed.data.repoUrl }),
    });
  } catch {
    return NextResponse.json({ error: 'Worker unreachable' }, { status: 502 });
  }

  if (workerResponse.status === 202) {
    const data = (await workerResponse.json()) as {
      scanId: string;
      status: string;
      pollUrl: string;
    };
    return NextResponse.json(
      { scanId: data.scanId, status: data.status, pollUrl: data.pollUrl },
      { status: 202 },
    );
  }

  // Proxy 400/401/429 errors from the worker
  if ([400, 401, 429].includes(workerResponse.status)) {
    const errorBody = (await workerResponse.json()) as unknown;
    return NextResponse.json(errorBody, { status: workerResponse.status });
  }

  // Fallback for unexpected worker errors
  return NextResponse.json({ error: 'Worker unreachable' }, { status: 502 });
}
