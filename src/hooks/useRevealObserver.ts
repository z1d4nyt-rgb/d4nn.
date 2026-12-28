import { useEffect } from 'react';

/**
 * Observes every `[data-reveal]` element on the page (including ones added
 * later, e.g. after filtering projects) and adds `.is-inview` when it enters
 * the viewport. Reveal styling lives in CSS.
 */
export function useRevealObserver(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    if (typeof IntersectionObserver === 'undefined') {
      document
        .querySelectorAll<HTMLElement>('[data-reveal]')
        .forEach((el) => el.classList.add('is-inview'));
      return;
    }

    const tracked = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    );

    const scan = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-inview)').forEach((el) => {
        if (tracked.has(el)) return;
        tracked.add(el);
        observer.observe(el);
      });
    };

    scan();

    const mutationObserver = new MutationObserver(() => scan());
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
    };
  }, [enabled]);
}
