import type { Metadata } from 'next';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'ShipKit — Production Readiness Scanner',
  description: 'Scan AI-generated apps for production readiness issues',
};

/**
 * Root layout: applies React Query and Sonner toast providers.
 * Auth state is read from Supabase session cookies — no client provider needed.
 * @param children Page content
 * @returns HTML shell with provider tree
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
