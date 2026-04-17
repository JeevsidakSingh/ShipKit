// Root layout — implementation in Phase 4
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ShipKit — Production Readiness Scanner',
  description: 'Scan AI-generated apps for production readiness issues',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
