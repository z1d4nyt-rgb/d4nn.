import { useCallback, useEffect, useState } from 'react';
import { Preloader, type PreloaderPhase } from '../components/Preloader';
import { Cursor } from '../components/Cursor';
import { ScrollProgress } from '../components/ScrollProgress';
import { Navbar } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { Marquee } from '../components/Marquee';
import { Work } from '../components/Work';
import { Testimonials } from '../components/Testimonials';
import { About } from '../components/About';
import { Stack } from '../components/Stack';
import { Services } from '../components/Services';
import { Process } from '../components/Process';
import { Faq } from '../components/Faq';
import { Contact } from '../components/Contact';
import { Footer } from '../components/Footer';
import { api } from '../lib/api';
import { homeMeta } from '../lib/meta';
import {
  prefersReducedMotion,
  scrollToHash,
  setScrollLocked,
} from '../lib/scroll';
import { TICKER_ITEMS } from '../lib/site';
import { useRevealObserver } from '../hooks/useRevealObserver';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import type { Availability, PublicStats } from '../types';

let homeIntroPlayed = false;

interface HomePageProps {
  availability: Availability;
  hash: string;
}

export default function HomePage({ availability, hash }: HomePageProps) {
  const [phase, setPhase] = useState<PreloaderPhase>(() =>
    prefersReducedMotion() || homeIntroPlayed ? 'done' : 'loading',
  );
  const [stats, setStats] = useState<PublicStats | null>(null);

  const ready = phase !== 'loading';
  useRevealObserver();
  useDocumentMeta(homeMeta());

  const refreshStats = useCallback(async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch {
      /* silent — stats are non-critical */
    }
  }, []);

  // Lock scrolling behind the preloader curtain.
  useEffect(() => {
    setScrollLocked(phase !== 'done');
    if (phase === 'done') homeIntroPlayed = true;
  }, [phase]);

  // Returning from another route: unlock scroll no matter what.
  useEffect(
    () => () => {
      setScrollLocked(false);
    },
    [],
  );

  // Register one visit per browser session, then load live stats.
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      let alreadyVisited = false;
      try {
        alreadyVisited = Boolean(window.sessionStorage.getItem('d4nn:visited'));
        if (!alreadyVisited) window.sessionStorage.setItem('d4nn:visited', '1');
      } catch {
        alreadyVisited = false;
      }

      if (!alreadyVisited) {
        try {
          await api.registerVisit();
        } catch {
          /* offline / API down — ignore */
        }
      }

      try {
        const data = await api.getStats();
        if (!cancelled) setStats(data);
      } catch {
        /* silent */
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  // Deep links such as /#contact or navigation from a case study ("/#work").
  useEffect(() => {
    if (phase !== 'done' || !hash) return;
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        scrollToHash(hash);
      }, 80);
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [phase, hash]);

  const handleCountComplete = useCallback(() => setPhase('exiting'), []);
  const handleExitComplete = useCallback(() => setPhase('done'), []);

  return (
    <div className="site">
      <a href="#main" className="skip-link">
        Langsung ke konten
      </a>

      {phase !== 'done' && (
        <Preloader
          phase={phase}
          onCountComplete={handleCountComplete}
          onExitComplete={handleExitComplete}
        />
      )}

      <Cursor />
      <div className="grain" aria-hidden="true" />
      <ScrollProgress />
      <Navbar availability={availability} />

      <main id="main" tabIndex={-1}>
        <Hero ready={ready} stats={stats} availability={availability} />

        <div className="ticker" aria-hidden="true">
          <Marquee items={TICKER_ITEMS} variant="light" speed={28} repeat={2} />
        </div>

        <Work onStatsRefresh={refreshStats} />
        <Testimonials />
        <About />
        <Stack />
        <Services />
        <Process />
        <Faq />
        <Contact availability={availability} />
      </main>

      <Footer availability={availability} />
    </div>
  );
}
