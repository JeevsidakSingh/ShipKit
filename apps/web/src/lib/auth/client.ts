'use client';

import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * Initiates GitHub OAuth sign-in via Supabase.
 * Redirects to GitHub, then back to /auth/callback.
 * @param next Path to redirect to after successful sign-in (default: /dashboard)
 */
export async function signInWithGitHub(next = '/dashboard') {
  const supabase = createSupabaseBrowserClient();
  await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: `${window.location.origin}/auth/callback?next=${next}`,
    },
  });
}

/**
 * Signs the current user out and reloads to the home page.
 */
export async function signOut() {
  const supabase = createSupabaseBrowserClient();
  await supabase.auth.signOut();
  window.location.href = '/';
}
