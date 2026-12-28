import { useEffect } from 'react';
import Lenis from 'lenis';
import { prefersReducedMotion } from '../lib/scroll';

/**
 * Buttery smooth scrolling + smooth in-page anchor navigation.
 * Skipped for reduced-motion users and for the admin panel.
 */
export function useSmoothScroll(enabled = true): void {
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
    });
    window.__lenis = lenis;

    if (document.documentElement.classList.contains('scroll-locked')) {
      lenis.stop();
    }

    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute('href');
      if (!hash || hash.length < 2) return;
      const target = document.getElementById(hash.slice(1));
      if (!target) return;

      event.preventDefault();
      lenis.scrollTo(target, { offset: -70, duration: 1.4 });
      window.history.replaceState(null, '', hash);
    };

    document.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('click', onClick);
      lenis.destroy();
      if (window.__lenis === lenis) window.__lenis = null;
      document.documentElement.classList.remove('scroll-locked');
    };
  }, [enabled]);
}
