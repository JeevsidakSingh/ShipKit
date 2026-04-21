'use client';

import { useEffect, useState } from 'react';
import { Nav } from '@/components/landing/Nav';
import { ScanInputForm } from '@/components/landing/ScanInputForm';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

// RecentScans implemented in dashboard phase
function RecentScans(): null {
  return null;
}

/**
 * Scan page — allows users to submit a new production-readiness scan.
 * Shows recent scans below the form when the user is authenticated.
 * @returns The new scan submission page.
 */
export default function ScanPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => {
      setIsAuthenticated(!!data.user);
    });
  }, []);

  return (
    <main>
      <Nav />
      <section className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="mb-3 text-3xl font-bold tracking-tight text-white">
          New Scan
        </h1>
        <p className="mb-8 text-zinc-400">
          Paste a public GitHub repo URL to run a free production readiness scan.
        </p>
        <ScanInputForm />
        {isAuthenticated && <RecentScans />}
      </section>
    </main>
  );
}
