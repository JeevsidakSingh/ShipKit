'use client';

import * as React from 'react';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

interface Props {
  scanId: string;
}

/**
 * Copies the public report URL to the clipboard and shows a toast notification.
 * Anonymous reports are always public-readable so no auth check is needed.
 * @param props.scanId - UUID of the scan whose URL will be copied
 * @returns A small outline button with a share icon
 */
export function ShareButton({ scanId }: Props) {
  /**
   * Writes the canonical report URL to the clipboard and confirms with a toast.
   */
  function handleClick(): void {
    const url = `${window.location.origin}/scan/${scanId}`;
    navigator.clipboard.writeText(url).then(() => {
      toast.success('Link copied');
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick}>
      <Share2 className="mr-1.5 h-4 w-4" />
      Share
    </Button>
  );
}
