import * as React from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Nav } from '@/components/landing/Nav';
import { APIKeyPanel } from '@/components/settings/APIKeyPanel';
import { BillingPanel } from '@/components/settings/BillingPanel';
import { GitHubPanel } from '@/components/settings/GitHubPanel';

/**
 * Server component for the /settings route.
 * Checks authentication server-side and redirects unauthenticated users to /login.
 * @returns Settings page layout
 */
export default async function SettingsPage() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-background">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="mb-8 text-2xl font-bold tracking-tight text-foreground">
          Account Settings
        </h1>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="api-key-heading">
            <h2 id="api-key-heading" className="sr-only">
              API Key
            </h2>
            <APIKeyPanel />
          </section>

          <section aria-labelledby="billing-heading">
            <h2 id="billing-heading" className="sr-only">
              Plan &amp; Billing
            </h2>
            <BillingPanel />
          </section>

          <section aria-labelledby="github-heading">
            <h2 id="github-heading" className="sr-only">
              GitHub Connection
            </h2>
            <GitHubPanel />
          </section>
        </div>
      </main>
    </div>
  );
}
