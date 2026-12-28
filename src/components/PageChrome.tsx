import type { ReactNode } from 'react';
import { Cursor } from './Cursor';
import { ScrollProgress } from './ScrollProgress';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import type { Availability } from '../types';

interface PageChromeProps {
  availability: Availability;
  children: ReactNode;
}

/** Shared chrome for sub-pages (case study, 404) — no preloader, no home-only sections. */
export function PageChrome({ availability, children }: PageChromeProps) {
  return (
    <div className="site site--subpage">
      <a href="#main" className="skip-link">
        Langsung ke konten
      </a>
      <Cursor />
      <div className="grain" aria-hidden="true" />
      <ScrollProgress />
      <Navbar availability={availability} pageMode />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer availability={availability} pageMode />
    </div>
  );
}
