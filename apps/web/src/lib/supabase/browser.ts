import { createBrowserClient } from '@supabase/ssr';

/**
 * Creates a Supabase client for use in browser (Client Components).
 * Re-use the same instance via module-level singleton.
 * @returns Supabase browser client
 */
export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
