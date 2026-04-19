import { vi, describe, it, expect } from 'vitest';

// Mock bull before importing queue — prevents real Redis connections in tests
vi.mock('bull', () => {
  const addMock = vi.fn().mockResolvedValue({ id: 'job-123' });
  const Queue = vi.fn().mockImplementation(() => ({ add: addMock }));
  // Expose addMock so tests can assert on it
  (Queue as unknown as Record<string, unknown>).__addMock = addMock;
  return { default: Queue };
});

import Bull from 'bull';
import { addScanJob } from '../jobs/queue';
import type { ScanPayload } from '@shipkit/types';

/** Minimal valid ScanPayload for testing */
const testPayload: ScanPayload = {
  scanId: '00000000-0000-0000-0000-000000000001',
  apiKey: 'test-key',
  repoUrl: 'https://github.com/example/repo',
  repoName: 'example/repo',
  framework: 'nextjs-app',
  authLibDetected: null,
  dbLibDetected: null,
  staticFindings: [],
  routeSnippets: [],
  configSnippets: [],
  errorSnippets: [],
  hasDockerfile: false,
  hasEnvExample: false,
  hasHealthCheck: false,
  hasGitignore: false,
  routeCount: 0,
  packageJson: { name: 'test-app', scripts: {}, dependencies: {} },
};

describe('addScanJob', () => {
  it('enqueues a job with the correct data', async () => {
    await addScanJob(testPayload, 'user-1', 'free');

    const addMock = (Bull as unknown as Record<string, unknown>).__addMock as ReturnType<typeof vi.fn>;
    expect(addMock).toHaveBeenCalledWith(
      'analyze',
      { payload: testPayload, userId: 'user-1', plan: 'free' },
      expect.objectContaining({
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: { count: 100 },
      }),
    );
  });

  it('does not throw when Bull resolves successfully', async () => {
    await expect(addScanJob(testPayload, 'user-2', 'pro')).resolves.toBeUndefined();
  });

  it('propagates errors when Bull rejects', async () => {
    const addMock = (Bull as unknown as Record<string, unknown>).__addMock as ReturnType<typeof vi.fn>;
    addMock.mockRejectedValueOnce(new Error('Redis connection refused'));
    await expect(addScanJob(testPayload, 'user-3', 'team')).rejects.toThrow('Redis connection refused');
  });
});
