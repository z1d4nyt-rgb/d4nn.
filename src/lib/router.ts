import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'case-study'; slug: string }
  | { name: 'admin' }
  | { name: 'not-found'; path: string };

export interface LocationState {
  pathname: string;
  search: string;
  hash: string;
  route: Route;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseRoute(pathname: string): Route {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') return { name: 'home' };
  if (normalized === '/admin') return { name: 'admin' };
  const match = /^\/work\/([^/]+)$/.exec(normalized);
  if (match) return { name: 'case-study', slug: safeDecode(match[1]) };
  return { name: 'not-found', path: pathname };
}

export function readLocation(): LocationState {
  const { pathname, search, hash } = window.location;
  return { pathname, search, hash, route: parseRoute(pathname) };
}

export function navigate(to: string, { replace = false }: { replace?: boolean } = {}): void {
  const url = new URL(to, window.location.origin);
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next === current) {
    window.dispatchEvent(new PopStateEvent('popstate'));
    return;
  }
  if (replace) window.history.replaceState(null, '', next);
  else window.history.pushState(null, '', next);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function useLocation(): LocationState {
  const [location, setLocation] = useState<LocationState>(() => readLocation());

  useEffect(() => {
    const onChange = () => setLocation(readLocation());
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);

  return location;
}

/** Intercept same-origin internal anchor clicks and route them client-side. */
export function useInternalLinks(): void {
  useEffect(() => {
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
      const anchor = event.target.closest<HTMLAnchorElement>('a[href]');
      if (!anchor) return;
      if (anchor.hasAttribute('download') || anchor.dataset.routerIgnore === 'true') return;
      if (anchor.target && anchor.target !== '_self') return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      let url: URL;
      try {
        url = new URL(rawHref, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (/^\/api(\/|$)/.test(url.pathname) || /^\/og\//.test(url.pathname)) return;
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;

      event.preventDefault();
      navigate(`${url.pathname}${url.search}${url.hash}`);
    };

    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}

/** Helper for React components that render anchor elements but need a callback. */
export function handleInternalClick(
  event: ReactMouseEvent<HTMLAnchorElement>,
  to: string,
): void {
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
  event.preventDefault();
  navigate(to);
}
