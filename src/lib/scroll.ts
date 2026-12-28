import type Lenis from 'lenis';

declare global {
  interface Window {
    __lenis?: Lenis | null;
  }
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function setScrollLocked(locked: boolean): void {
  const lenis = window.__lenis;
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
  document.documentElement.classList.toggle('scroll-locked', locked);
}

export function scrollToTop(immediate = false): void {
  const reduce = immediate || prefersReducedMotion();
  if (window.__lenis) {
    window.__lenis.scrollTo(0, immediate ? { immediate: true, force: true } : { duration: 1.4 });
    return;
  }
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
}

/** Scroll to an in-page anchor, honoring the fixed navbar offset. */
export function scrollToHash(hash: string, { immediate = false } = {}): boolean {
  const id = hash.replace(/^#/, '');
  if (!id) return false;
  if (id === 'home' || id === 'top') {
    scrollToTop(immediate);
    return true;
  }
  const target = document.getElementById(id);
  if (!target) return false;
  const reduce = immediate || prefersReducedMotion();
  if (window.__lenis) {
    window.__lenis.scrollTo(target, {
      offset: -70,
      duration: reduce ? 0 : 1.25,
      immediate: reduce,
      force: true,
    });
  } else {
    const top = target.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
  }
  return true;
}
