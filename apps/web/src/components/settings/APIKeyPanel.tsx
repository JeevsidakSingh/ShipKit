'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useUserContext } from '@/contexts/UserContext';
import { queryKeys } from '@/lib/query-keys';

/**
 * Displays a masked API key with a disabled copy button and a regenerate action.
 * The actual key is never shown — only a masked representation is displayed.
 * Copy is disabled because the real key is stored only as a hash in the DB.
 * @returns APIKeyPanel element
 */
export function APIKeyPanel() {
  const { user } = useUserContext();
  const queryClient = useQueryClient();
  const [isRegenerating, setIsRegenerating] = React.useState(false);

  const maskedKey = `sk-ship-${'*'.repeat(24)}${user?.id.slice(-4) ?? '????'}`;

  /**
   * Shows a confirmation dialog then POSTs to regenerate the key.
   * Invalidates the user query cache so the context reflects the new key state.
   */
  async function handleRegenerate(): Promise<void> {
    const confirmed = window.confirm(
      'Regenerating your API key will immediately invalidate your current key. Continue?',
    );
    if (!confirmed) return;

    setIsRegenerating(true);
    try {
      const res = await fetch('/api/settings/regenerate-key', { method: 'POST' });
      if (!res.ok) throw new Error('Request failed');
      toast.success('API key regenerated');
      queryClient.invalidateQueries({ queryKey: queryKeys.user() });
    } catch {
      toast.error('Failed to regenerate key');
    } finally {
      setIsRegenerating(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-4 text-base font-semibold text-foreground">API Key</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Use your API key to authenticate CLI and direct API requests.
      </p>
      <div className="flex items-center gap-3 rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-sm text-foreground">
        <span className="flex-1 select-all" data-testid="masked-key">
          {maskedKey}
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled
          title="Key can only be copied immediately after generation — regenerate to get a new key"
        >
          Copy
        </Button>
      </div>
      <div className="mt-4">
        <Button variant="outline" size="sm" onClick={handleRegenerate} disabled={isRegenerating}>
          {isRegenerating ? 'Regenerating...' : 'Regenerate Key'}
        </Button>
      </div>
    </div>
  );
}
