import { useEffect, useState } from 'react';

export type RouteName =
  | 'home' | 'order' | 'track' | 'privacy' | 'terms' | 'support' | 'delete-account'
  | 'owner' | 'dashboard';

export interface Route {
  name: RouteName;
  section?: string;
  dashboardSection?: string;
}

const ROUTES: Record<string, RouteName> = {
  '': 'home',
  '/': 'home',
  '/order': 'order',
  '/track': 'track',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/support': 'support',
  '/delete-account': 'delete-account',
  '/owner': 'owner',
  '/dashboard': 'dashboard',
};

export function parseRoute(hash = window.location.hash): Route {
  // Vercel redirects clean paths to hash routes, but this fallback also makes
  // a refreshed /order or /track URL work in local preview and Capacitor.
  const fallbackPath = !hash && typeof window !== 'undefined' ? window.location.pathname : '/';
  const raw = hash.replace(/^#/, '') || fallbackPath;
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  const normalized = path.length > 1 ? path.replace(/\/$/, '') : path;
  return {
    name: ROUTES[normalized] ?? 'home',
    section: params.get('section') ?? undefined,
    dashboardSection: params.get('tab') ?? undefined,
  };
}

export function routeHref(name: RouteName, params?: Record<string, string>): string {
  const path = name === 'home' ? '/' : `/${name}`;
  const query = params ? `?${new URLSearchParams(params).toString()}` : '';
  return `#${path}${query}`;
}

export function navigate(name: RouteName, params?: Record<string, string>): void {
  window.location.hash = routeHref(name, params).slice(1);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute());
  useEffect(() => {
    const onChange = () => {
      const next = parseRoute();
      setRoute(next);
      if (!next.section) window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function scrollToSection(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  element.focus({ preventScroll: true });
}
