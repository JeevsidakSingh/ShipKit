import * as React from 'react';
import { ShieldAlert, Lock, Rocket, AlertTriangle, Package, Settings } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

/** Metadata for a single check category card */
interface CheckCard {
  icon: React.ComponentType<{ className?: string | undefined }>;
  title: string;
  description: string;
}

const CHECKS: CheckCard[] = [
  {
    icon: ShieldAlert,
    title: 'Secrets',
    description: 'Scans for hardcoded API keys, tokens, and credentials',
  },
  {
    icon: Lock,
    title: 'Auth',
    description: 'Detects unprotected routes and missing authentication patterns',
  },
  {
    icon: Rocket,
    title: 'Deployment',
    description: 'Checks Dockerfile, health endpoints, and build config',
  },
  {
    icon: AlertTriangle,
    title: 'Errors',
    description: 'Finds unhandled promise rejections and missing error boundaries',
  },
  {
    icon: Package,
    title: 'Dependencies',
    description: 'Audits for vulnerable packages and hallucinated npm modules',
  },
  {
    icon: Settings,
    title: 'Config',
    description: 'Validates env var setup, .env.example, and config files',
  },
];

/**
 * Grid of 6 cards showing the check categories ShipKit runs.
 * Server component — static, no client-side state.
 * @returns Section element containing the responsive grid
 */
export function ChecksGrid() {
  return (
    <section className="py-20 px-4 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-3xl font-bold tracking-tight text-foreground mb-12">
          What ShipKit checks
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {CHECKS.map((check) => {
            const Icon = check.icon;
            return (
              <Card key={check.title} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <Icon className="h-7 w-7 text-primary mb-2" />
                  <CardTitle className="text-base">{check.title}</CardTitle>
                  <CardDescription>{check.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
