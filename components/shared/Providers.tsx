'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import { GitHubError } from '@/lib/github/errors';
import { BASE, STATIC } from '@/lib/site';
import { useApp } from '@/stores/app';
import Ambience from './Ambience';

export default function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 10 * 60_000, gcTime: 30 * 60_000, refetchOnWindowFocus: false, retry: (n, e) => n < 1 && e instanceof GitHubError && ['network', 'timeout', 'upstream'].includes(e.code) } } }));
  const theme = useApp((s) => s.theme), still = useApp((s) => s.reducedMotion);
  useEffect(() => {
    void useApp.persist.rehydrate(); // after mount, so server and client markup agree
    const t = new URLSearchParams(location.search).get('theme'); if (t === 'terra' || t === 'sakura') useApp.setState({ theme: t });
    // A pretty /city/name link opened on static hosting lands on the 404 page: send it to the query form.
    const m = STATIC && location.pathname.slice(BASE.length).match(/^\/city\/([a-z\d-]{1,39})\/?$/i); if (m && document.querySelector('[data-notfound]')) location.replace(`${BASE}/city/?u=${m[1]}${location.search.replace('?', '&')}`);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { document.documentElement.dataset.still = String(still === true); }, [still]);
  return <QueryClientProvider client={client}><MotionConfig reducedMotion={still === null ? 'user' : still ? 'always' : 'never'}>{children}</MotionConfig><Ambience /></QueryClientProvider>;
}
