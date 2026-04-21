'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Shape of the /api/scan 202 response */
interface ScanResponse {
  scanId: string;
}

/**
 * Controlled form component for submitting a GitHub repo URL for scanning.
 * Validates the URL client-side, POSTs to /api/scan, then redirects to the progress page.
 * @returns Form element with URL input and submit button
 */
export function ScanInputForm() {
  const router = useRouter();
  const [repoUrl, setRepoUrl] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  /**
   * Validates that the URL begins with the GitHub HTTPS prefix.
   * @param url The URL string to validate
   * @returns true if valid GitHub URL
   */
  function isValidGitHubUrl(url: string): boolean {
    return url.trim().startsWith('https://github.com/');
  }

  /**
   * Handles form submission: validates, posts to API, redirects on success.
   * @param e Form submit event
   */
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isValidGitHubUrl(repoUrl)) {
      setError('Please enter a valid GitHub URL (https://github.com/...)');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl }),
      });

      if (res.status === 202) {
        const data = (await res.json()) as ScanResponse;
        router.push(`/scan/${data.scanId}/progress`);
      } else {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        toast.error(body.message ?? 'Something went wrong. Please try again.');
      }
    } catch {
      toast.error('Network error. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => {
              setRepoUrl(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://github.com/your/repo"
            className={cn(
              'w-full h-11 rounded-md border px-4 py-2 text-sm bg-background text-foreground',
              'placeholder:text-muted-foreground',
              'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
              error ? 'border-destructive focus:ring-destructive' : 'border-input',
            )}
            disabled={isLoading}
            aria-label="GitHub repository URL"
            aria-describedby={error ? 'scan-url-error' : undefined}
          />
          {error && (
            <p id="scan-url-error" className="mt-1.5 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <Button
          type="submit"
          variant="default"
          size="default"
          disabled={isLoading}
          className="h-11 px-6 shrink-0"
        >
          {isLoading ? 'Scanning…' : 'Scan Free →'}
        </Button>
      </div>
    </form>
  );
}
