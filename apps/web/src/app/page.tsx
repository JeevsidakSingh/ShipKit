import { Nav } from '@/components/landing/Nav';
import { HeroSection } from '@/components/landing/HeroSection';
import { TrustBar } from '@/components/landing/TrustBar';
import { ScoreDemo } from '@/components/landing/ScoreDemo';
import { ChecksGrid } from '@/components/landing/ChecksGrid';
import { PricingTeaser } from '@/components/landing/PricingTeaser';

/**
 * Landing page — server component assembling all marketing sections.
 * @returns The ShipKit marketing home page.
 */
export default function HomePage() {
  return (
    <main>
      <Nav />
      <HeroSection />
      <TrustBar />
      <ScoreDemo />
      <ChecksGrid />
      <PricingTeaser />
      <footer className="border-t border-zinc-800 py-8 text-center text-sm text-zinc-500">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-2 px-4 sm:flex-row sm:justify-between">
          <span>© 2026 ShipKit</span>
          <nav className="flex gap-4">
            <a
              href="https://github.com/shipkit"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-300 transition-colors"
            >
              GitHub
            </a>
            <a href="/privacy" className="hover:text-zinc-300 transition-colors">
              Privacy
            </a>
            <a href="/terms" className="hover:text-zinc-300 transition-colors">
              Terms
            </a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
