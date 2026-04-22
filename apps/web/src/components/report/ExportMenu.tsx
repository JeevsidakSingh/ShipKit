'use client';

import * as React from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import type { Plan } from '@shipkit/types';
import { cn } from '@/lib/utils';

interface Props {
  scanId: string;
  plan: Plan;
}

interface MenuItem {
  label: string;
  format: 'json' | 'html' | 'markdown';
  proOnly: boolean;
}

const MENU_ITEMS: MenuItem[] = [
  { label: 'Download JSON', format: 'json', proOnly: false },
  { label: 'Download HTML', format: 'html', proOnly: true },
  { label: 'Copy Markdown', format: 'markdown', proOnly: true },
];

/**
 * Checks whether a plan has access to pro-only export formats.
 * @param plan - The user's current subscription plan
 * @returns true if the plan is one_time, pro, or team
 */
function isPaidPlan(plan: Plan): boolean {
  return plan === 'one_time' || plan === 'pro' || plan === 'team';
}

/**
 * Dropdown menu that lets users export a scan report in different formats.
 * Free users can only access JSON; paid users get JSON, HTML, and Markdown.
 * @param props.scanId - UUID of the scan to export
 * @param props.plan - The current user's subscription plan
 * @returns A dropdown button with export format options
 */
export function ExportMenu({ scanId, plan }: Props) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const paid = isPaidPlan(plan);

  React.useEffect(() => {
    /**
     * Closes the dropdown when the user clicks outside the component.
     * @param event - The global mouse click event
     */
    function handleOutsideClick(event: MouseEvent): void {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    if (open) {
      document.addEventListener('mousedown', handleOutsideClick);
    }

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5',
          'text-sm font-medium text-gray-700 shadow-sm',
          'hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2',
        )}
        aria-haspopup="true"
        aria-expanded={open}
      >
        Export
        <ChevronDown className="h-4 w-4" />
      </button>

      {open && (
        <div
          className={cn(
            'absolute right-0 mt-1 w-48 origin-top-right',
            'rounded-lg border border-gray-200 bg-white shadow-md',
            'z-50 overflow-hidden',
          )}
          role="menu"
        >
          {MENU_ITEMS.map((item) => {
            const locked = item.proOnly && !paid;
            const href = `/api/scan/${scanId}/export?format=${item.format}`;

            return locked ? (
              <div
                key={item.format}
                role="menuitem"
                aria-disabled="true"
                title="Pro feature"
                className="flex cursor-not-allowed items-center justify-between px-4 py-2 text-sm text-gray-400"
              >
                <span>{item.label}</span>
                <Lock className="h-3.5 w-3.5 flex-shrink-0" aria-label="Pro feature" />
              </div>
            ) : (
              <a
                key={item.format}
                href={href}
                download
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                {item.label}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
