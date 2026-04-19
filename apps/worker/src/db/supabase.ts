import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let _supabase: SupabaseClient | null = null;

/**
 * Returns a lazily-initialized Supabase client singleton.
 * Throws at call time (not import time) if env vars are missing.
 * @returns SupabaseClient instance
 */
export function getSupabase(): SupabaseClient {
  if (!_supabase) {
    const url = process.env['SUPABASE_URL'];
    const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
    if (!url || !key) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    }
    _supabase = createClient(url, key);
  }
  return _supabase;
}

/**
 * Lazy proxy for the Supabase client.
 * Accessing any property will trigger lazy initialization.
 */
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (getSupabase() as any)[prop];
  },
});
