import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Creates a Supabase client for use in Server Components and Route Handlers.
 * Reads cookies from the incoming request via next/headers.
 * @returns Supabase server client
 */
export function createSupabaseServerClient() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              if (options) {
                cookieStore.set({ name, value, ...options });
              } else {
                cookieStore.set(name, value);
              }
            }
          } catch {
            // setAll is called from a Server Component — safe to ignore
          }
        },
      },
    },
  );
}
