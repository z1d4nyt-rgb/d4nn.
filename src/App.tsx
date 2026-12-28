import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import HomePage from './pages/HomePage';
import { useInternalLinks, useLocation } from './lib/router';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { api } from './lib/api';
import { scrollToTop } from './lib/scroll';
import { DEFAULT_AVAILABILITY } from './lib/site';
import type { Availability } from './types';

const Admin = lazy(() =>
  import('./components/Admin').then((module) => ({ default: module.Admin })),
);
const CaseStudyPage = lazy(() => import('./pages/CaseStudyPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function RouteFallback() {
  return (
    <div className="route-loader" role="status" aria-live="polite">
      <span className="route-loader__spinner" aria-hidden="true" />
      <span>Memuat…</span>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const route = location.route;
  const [availability, setAvailability] = useState<Availability>(DEFAULT_AVAILABILITY);

  useInternalLinks();
  useSmoothScroll(route.name !== 'admin');

  useEffect(() => {
    if (route.name === 'admin') return;
    const controller = new AbortController();
    api
      .getSite(controller.signal)
      .then((response) => setAvailability(response.availability))
      .catch(() => {
        /* keep defaults when the API is unreachable */
      });
    return () => controller.abort();
  }, [route.name]);

  // On pathname change: snap to the top and move focus to the new page's <main>.
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    scrollToTop(true);
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById('main');
      main?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname]);

  if (route.name === 'admin') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <Admin />
      </Suspense>
    );
  }

  if (route.name === 'case-study') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <CaseStudyPage slug={route.slug} availability={availability} />
      </Suspense>
    );
  }

  if (route.name === 'not-found') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <NotFoundPage availability={availability} />
      </Suspense>
    );
  }

  return <HomePage availability={availability} hash={location.hash} />;
}
