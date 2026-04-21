import * as React from 'react';
import { ScanInputForm } from './ScanInputForm';

/**
 * Hero section for the landing page.
 * Contains the main headline, subheading, and the scan input form.
 * Server component — no client-side state.
 * @returns Section element with id="scan-input" for anchor scroll
 */
export function HeroSection() {
  return (
    <section
      id="scan-input"
      className="flex flex-col items-center justify-center px-4 pt-24 pb-20 text-center sm:px-6"
    >
      <div className="mx-auto max-w-3xl">
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
          Is your vibe-coded app{' '}
          <span className="text-primary">ready to ship?</span>
        </h1>
        <p className="mt-6 text-lg text-muted-foreground sm:text-xl">
          Paste your GitHub URL. Get a Production Readiness Score in 30s.
        </p>
        <div className="mt-10 w-full max-w-xl mx-auto">
          <ScanInputForm />
        </div>
      </div>
    </section>
  );
}
