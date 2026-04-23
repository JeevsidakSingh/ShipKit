import * as React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DashboardContent } from './DashboardContent';
import { Nav } from '@/components/landing/Nav';

/**
 * Server component for the /dashboard route.
 * Checks authentication server-side and redirects unauthenticated users to /login.
 * Renders the Nav and delegates to the client-side DashboardContent component.
 * @returns Dashboard page layout
 */
export default async function DashboardPage() {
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
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">My Scans</h1>
          <Link
            href="/scan"
            className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            + New Scan
          </Link>
        </div>
        <DashboardContent />
      </main>
    </div>
  );
}
