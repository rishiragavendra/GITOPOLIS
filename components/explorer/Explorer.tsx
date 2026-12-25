'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Camera, CloudSun, Landmark, Map as MapIcon, Maximize, Settings2, Share2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ShareDialog from '@/components/share/ShareDialog';
import { Brand, Mark, ThemeSwitch } from '@/components/shared/ui';
import type { pick } from '@/engine/render/CityLayer';
import { analyse } from '@/lib/analyse';
import { loadDataset, type Query, SOURCE_LABEL } from '@/lib/data/client';
import { GitHubError } from '@/lib/github/errors';
import { synthetic } from '@/lib/share';
import { cityPath } from '@/lib/site';
import { resetSession, type Season, useApp, type Weather } from '@/stores/app';
import type { Dataset } from '@/types';
import Construction, { type Step } from './Construction';
import Diagnostics from './Diagnostics';
import Inspector from './Inspector';
import { Analytics, CameraPanel, Legacy, Overview, selectDay, selectLandmark, SettingsPanel, SkyPanel } from './panels';
import Timeline from './Timeline';

const Stage = dynamic(() => import('@/engine/render/Stage'), { ssr: false });
type Panel = 'lead' | 'overview' | 'analytics' | 'legacy' | 'camera' | 'sky' | 'settings' | null;
const LEFT: { id: Exclude<Panel, null>; name: string; icon: typeof Camera }[] = [{ id: 'overview', name: 'City', icon: MapIcon }, { id: 'analytics', name: 'Numbers', icon: BarChart3 }, { id: 'legacy', name: 'Legacy', icon: Landmark }];
const RIGHT: { id: Exclude<Panel, null>; name: string; icon: typeof Camera }[] = [{ id: 'camera', name: 'Camera', icon: Camera }, { id: 'sky', name: 'Sky', icon: CloudSun }, { id: 'settings', name: 'Settings', icon: Settings2 }];

/** Reads presentation choices from a shared link. They never touch the data. */
function useLinkedView() {
  useEffect(() => {
    resetSession(); const q = new URLSearchParams(location.search), s = useApp.getState(), h = Number(q.get('hour'));
    if (q.has('hour') && h >= 0 && h <= 24) s.set({ hour: h, cycle: false });
    const season = q.get('season'), weather = q.get('weather'); if (['spring', 'summer', 'autumn', 'winter'].includes(season!)) s.set({ season: season as Season }); if (['clear', 'cloudy', 'rain', 'mist', 'snow'].includes(weather!)) s.set({ weather: weather as Weather });
    return () => resetSession();
  }, []);
}

export default function Explorer({ query, dataset, title, lead }: { query?: Query; dataset?: Dataset; title?: string; lead?: { name: string; icon: typeof Camera; node: React.ReactNode } }) {
  const router = useRouter(), client = useQueryClient(); useLinkedView();
  const [year, setYear] = useState<string | null>(null), q: Query | null = useMemo(() => (query ? { ...query, ...(year ? { year, from: null, to: null } : {}) } : null), [query, year]);
  const key = ['dataset', q?.user.toLowerCase(), q?.year ?? null, q?.from ?? null, q?.to ?? null];
  const res = useQuery({ queryKey: key, queryFn: ({ signal }) => loadDataset(q!, signal), enabled: !!q });
  const data = dataset ?? res.data, analysis = useMemo(() => (data ? analyse(data) : null), [data]);
  const specs = useMemo(() => (data && analysis ? [{ id: 'main', data, analysis }] : []), [data, analysis]);
  const [phase, setPhase] = useState<'idle' | 'generating' | 'building' | 'ready'>('idle'), [panel, setPanel] = useState<Panel>(null), [sharing, setSharing] = useState(false), [toast, setToast] = useState<string | null>(null);
  const hasLead = !!lead, left = lead ? [{ id: 'lead' as const, name: lead.name, icon: lead.icon }, ...LEFT] : LEFT;
  const names = useApp((s) => s.names), theme = useApp((s) => s.theme), hour = useApp((s) => s.hour), season = useApp((s) => s.season), weather = useApp((s) => s.weather), selected = useApp((s) => s.selected ?? s.landmark), playing = useApp((s) => s.playing), set = useApp((s) => s.set);
  const ready = phase === 'building' || phase === 'ready';
  useEffect(() => { queueMicrotask(() => { if (innerWidth >= 1000) setPanel(hasLead ? 'lead' : 'overview'); if (new URLSearchParams(location.search).get('share') === '1') setSharing(true); }); }, [hasLead]);

  const who = data?.profile.name || data?.profile.login || q?.user || 'your city', name = (data && names[data.profile.login]) || title || `${who}’s city`;
  const path = data ? (synthetic(data) ? '/laboratory' : cityPath(data.profile.login, { year: data.range.year ?? undefined, from: data.range.year ? undefined : data.range.from, to: data.range.year ? undefined : data.range.to, theme, hour: hour === 9.6 ? undefined : Math.round(hour * 10) / 10, season: season === 'spring' ? undefined : season, weather: weather === 'clear' ? undefined : weather })) : '/';
  const onPick = useCallback((r: ReturnType<typeof pick>) => { if (!r) return; if ('plot' in r) selectDay(r.plot); else selectLandmark(r.landmark); }, []);
  const onPhase = useCallback((p: 'generating' | 'building' | 'ready') => setPhase((o) => (p === 'generating' && (o === 'ready' || o === 'building') ? o : p)), []);

  // Say well done once per new achievement, quietly.
  useEffect(() => {
    if (phase !== 'ready' || !analysis || !data || synthetic(data)) return; const s = useApp.getState(), k = `${data.profile.login}:${data.range.label}`, seen = s.celebrated[k], now = analysis.achievements.filter((a) => a.unlocked);
    const fresh = now.filter((a) => !seen?.includes(a.id)); if (!fresh.length) return; s.set({ celebrated: { ...s.celebrated, [k]: now.map((a) => a.id) } });
    queueMicrotask(() => setToast(fresh.length === 1 ? `New achievement: ${fresh[0].name}` : `${fresh.length} achievements unlocked`)); const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t);
  }, [phase, analysis, data]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; const s = useApp.getState();
      if (e.key === 'Escape') { if (s.selected !== null || s.landmark) s.set({ selected: null, landmark: null, resetAt: performance.now(), mode: 'orbit' }); else setPanel(null); }
      if (s.mode === 'walk' || !data) return;
      if (s.selected !== null && e.key === 'ArrowRight') selectDay(Math.min(data.days.length - 1, s.selected + 1)); if (s.selected !== null && e.key === 'ArrowLeft') selectDay(Math.max(0, s.selected - 1));
      if (s.selected !== null && e.key === 'ArrowDown') { e.preventDefault(); selectDay(Math.min(data.days.length - 1, s.selected + 7)); } if (s.selected !== null && e.key === 'ArrowUp') { e.preventDefault(); selectDay(Math.max(0, s.selected - 7)); }
      if (e.key === 'r') s.set({ mode: 'orbit', selected: null, landmark: null, resetAt: performance.now() }); if (e.key === 't') s.set({ theme: s.theme === 'terra' ? 'sakura' : 'terra' });
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [data]);

  useEffect(() => { if (selected !== null) queueMicrotask(() => setPanel((p) => (innerWidth < 768 || RIGHT.some((r) => r.id === p) ? null : p))); }, [selected]);
  const [narrow, setNarrow] = useState(false); useEffect(() => { const m = matchMedia('(max-width: 767px)'), f = () => setNarrow(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const framing = useMemo(() => (narrow ? { y: panel ? -0.24 : -0.05 } : { x: panel && !RIGHT.some((l) => l.id === panel) ? 0.11 : 0, y: -0.02 }), [narrow, panel]);

  const err = res.error instanceof GitHubError ? res.error : null, step: Step = !q && !data ? 'validate' : !data ? 'retrieve' : !analysis ? 'analyse' : phase === 'idle' || phase === 'generating' ? 'generate' : 'build';
  const changeYear = (y: number) => { setYear(String(y)); setPhase('idle'); if (data) history.replaceState(null, '', `${location.pathname}?${new URLSearchParams({ ...(new URLSearchParams(location.search).get('u') ? { u: data.profile.login } : {}), year: String(y), theme })}`); };
  const isLeft = left.some((l) => l.id === panel), content = data && analysis && panel && { lead: lead?.node, overview: <Overview data={data} analysis={analysis} onYear={changeYear} name={name} />, analytics: <Analytics data={data} analysis={analysis} />, legacy: <Legacy analysis={analysis} />, camera: <CameraPanel data={data} />, sky: <SkyPanel />, settings: <SettingsPanel onRefresh={q ? () => { try { sessionStorage.clear(); } catch { /* blocked */ } void client.invalidateQueries({ queryKey: key }); } : undefined} /> }[panel];
  const tab = (t: (typeof LEFT)[number], cls = '') => <button key={t.id} className={`plot plot-sm ${cls}`} aria-pressed={panel === t.id} onClick={() => setPanel(panel === t.id ? null : t.id)}><t.icon size={17} aria-hidden />{t.name}</button>;

  return (
    <main className="fixed inset-0 overflow-hidden bg-sky">
      {specs.length > 0 && <Stage className="absolute inset-0" specs={specs} framing={framing} onPick={onPick} onPhase={onPhase} label={`${name}: a 3D city of ${data!.days.length} days, ${analysis!.score.stats.activeDays} of them built`} />}
      {err || (res.error && !data) ? (
        <div className="absolute inset-0 grid place-items-center p-4"><div role="alert" className="slab w-[min(440px,100%)] p-6"><h1 className="text-3xl">{err?.code === 'not_found' || err?.code === 'invalid_username' ? 'No city there' : 'The builders are held up'}</h1><p className="mt-3">{err?.message ?? 'Something unexpected went wrong. Try again.'}{err?.retryAfter ? ` About ${err.retryAfter > 90 ? `${Math.ceil(err.retryAfter / 60)} minutes` : `${err.retryAfter} seconds`} to go.` : ''}</p><div className="mt-5 flex flex-wrap gap-3 pb-2"><button className="plot plot-go" onClick={() => void res.refetch()}>Try again</button><Link href="/" className="plot plot-dim">Search again</Link><Link href="/laboratory" className="plot plot-dim">Try a simulated city</Link></div></div></div>
      ) : !ready && <div className="absolute inset-0 grid place-items-center p-4"><Construction step={step} who={who} onCancel={() => { void client.cancelQueries({ queryKey: key }); router.push('/'); }} /></div>}

      {ready && data && analysis && <>
        <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 md:p-4 [&>*]:pointer-events-auto">
          <div className="slab-thin flex min-w-0 items-center gap-3 px-3 py-1.5"><Brand className="max-lg:hidden" /><Link href="/" className="lg:hidden" aria-label="Gitopolis home"><Mark /></Link>
            <div className="min-w-0 border-l-2 border-dim pl-3 leading-tight"><h1 className="truncate font-body! text-[15px] leading-tight! font-black!">{name}</h1><p className="truncate text-[13px] text-soft">Level {analysis.civ.level}, {data.range.label}<span className="max-md:hidden">. {SOURCE_LABEL[data.source]}</span>{synthetic(data) && <b className="md:hidden">. Synthetic</b>}{data.stale && '. Saved copy'}</p></div></div>
          <div className="flex shrink-0 gap-2"><div className="max-sm:hidden"><ThemeSwitch /></div><button className="plot plot-sm plot-go" onClick={() => { set({ playing: false }); setSharing(true); }}><Share2 size={17} aria-hidden />Share</button></div>
        </header>

        <nav aria-label="City panels" className="pointer-events-none absolute top-[74px] left-4 flex gap-2 max-md:hidden [&>*]:pointer-events-auto">{left.map((t) => tab(t))}</nav>
        <nav aria-label="View controls" className="pointer-events-none absolute top-[74px] right-4 flex gap-2 max-md:hidden [&>*]:pointer-events-auto">{RIGHT.map((t) => tab(t))}<button className="plot plot-sm" aria-label="Full screen" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}><Maximize size={17} /></button></nav>
        {content && <section aria-label={[...left, ...RIGHT].find((l) => l.id === panel)!.name} className={`slab scroll absolute z-10 max-md:inset-x-3 max-md:bottom-[74px] max-md:max-h-[54svh] md:top-[128px] md:max-h-[calc(100svh-258px)] md:w-[336px] ${isLeft ? 'md:left-4' : 'md:right-4'} p-5`}>{content}</section>}

        <div className="absolute top-20 right-3 md:top-[74px] md:right-auto md:left-1/2 md:-translate-x-1/2"><Diagnostics /></div>
        <div className="pointer-events-none absolute inset-x-3 bottom-[88px] z-20 flex justify-center max-md:bottom-[74px] md:inset-x-auto md:right-4 md:bottom-[122px]"><Inspector data={data} /></div>
        <footer className="pointer-events-none absolute inset-x-3 bottom-[82px] md:inset-x-4 md:bottom-5"><div className={panel ? 'max-md:hidden' : ''}><Timeline key={`${data.profile.login}${data.range.from}`} data={data} /></div></footer>
        <nav aria-label="Panels" className="absolute inset-x-3 bottom-3 flex justify-between gap-1.5 md:hidden">{[...left, ...RIGHT].map((t) => <button key={t.id} className="plot plot-sm flex-1 flex-col gap-0! px-0! text-[11px]!" aria-pressed={panel === t.id} onClick={() => { set({ selected: null, landmark: null }); setPanel(panel === t.id ? null : t.id); }}><t.icon size={18} aria-hidden />{t.name}</button>)}</nav>
        {toast && !playing && <button className="plot plot-sun absolute top-[132px] left-1/2 -translate-x-1/2! max-md:top-[76px]" onClick={() => { setToast(null); setPanel('legacy'); }}>{toast}</button>}
        <ShareDialog open={sharing} onClose={() => setSharing(false)} data={data} analysis={analysis} name={name} path={path} />
      </>}
    </main>
  );
}
