'use client';

import { signInWithGitHub } from '@/lib/auth/client';
import { Button } from '@/components/ui/button';
import { Github } from 'lucide-react';
import { useState } from 'react';

/**
 * Client component: triggers GitHub OAuth flow on click.
 * @param next Redirect path after successful sign-in
 */
export function LoginButton({ next }: { next?: string }) {
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    setLoading(true);
    await signInWithGitHub(next);
  }

  return (
    <Button onClick={handleSignIn} disabled={loading} className="w-full" size="lg">
      <Github className="mr-2 h-5 w-5" />
      {loading ? 'Redirecting…' : 'Continue with GitHub'}
    </Button>
  );
}
