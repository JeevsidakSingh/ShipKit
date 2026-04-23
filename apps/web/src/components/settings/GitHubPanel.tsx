'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { useUserContext } from '@/contexts/UserContext';
import { signInWithGitHub, signOut } from '@/lib/auth/client';

/**
 * Shows GitHub connection status and allows connecting or disconnecting the account.
 * Disconnect in v1 is implemented as a full sign-out.
 * @returns GitHubPanel element
 */
export function GitHubPanel() {
  const { user } = useUserContext();
  const [isLoading, setIsLoading] = React.useState(false);

  /**
   * Initiates GitHub OAuth sign-in flow.
   */
  async function handleConnect() {
    setIsLoading(true);
    await signInWithGitHub('/settings');
    setIsLoading(false);
  }

  /**
   * Signs the user out — effectively disconnects GitHub in v1.
   */
  async function handleDisconnect(): Promise<void> {
    setIsLoading(true);
    try {
      await signOut();
    } finally {
      setIsLoading(false);
    }
  }

  const isConnected = Boolean(user?.githubUsername);

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-4 text-base font-semibold text-foreground">GitHub Connection</h2>
      <div className="flex items-center justify-between">
        <div className="text-sm text-foreground">
          {isConnected ? (
            <span>
              Connected:{' '}
              <span className="font-medium text-primary" data-testid="github-username">
                @{user?.githubUsername}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">Not connected</span>
          )}
        </div>
        {isConnected ? (
          <Button variant="outline" size="sm" onClick={handleDisconnect} disabled={isLoading}>
            {isLoading ? 'Disconnecting...' : 'Disconnect'}
          </Button>
        ) : (
          <Button variant="default" size="sm" onClick={handleConnect} disabled={isLoading}>
            {isLoading ? 'Connecting...' : 'Connect GitHub'}
          </Button>
        )}
      </div>
    </div>
  );
}
