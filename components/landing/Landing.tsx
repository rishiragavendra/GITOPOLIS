'use client';
import gsap from 'gsap';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SearchForm from '@/components/shared/SearchForm';
import { Brand, Range, ThemeSwitch } from '@/components/shared/ui';
import type { Framing } from '@/engine/render/CameraRig';
import { useStill } from '@/engine/render/Stage';
import { analyse } from '@/lib/analyse';
import { levelDataset, thousand } from '@/lib/data/synthetic';
import { tierOf } from '@/lib/scoring/tiers';
import { REPO_URL } from '@/lib/site';
import { resetSession, useApp } from '@/stores/app';

const Stage = dynamic(() => import('@/engine/render/Stage'), { ssr: false });
const BuildingPreview = dynamic(() => import('./BuildingPreview'), { ssr: false });

/** Scrolling moves one real city through its story. Each chapter names a dataset, a place on screen and an hour. */
const CHAPTERS = [
  { id: 'hero', city: 'l9', x: 0.2, y: 0.02, zoom: 1.04, spin: 0, hour: 9.6 },
  { id: 'plot', city: 'l1', x: 0.23, y: 0.02, zoom: 1.0, spin: 0.5, hour: 9.6 },
  { id: 'burst', city: 'burst', x: -0.2, y: 0.02, zoom: 1.12, spin: 1.15, hour: 13 },
  { id: 'steady', city: 'steady', x: 0.2, y: 0.02, zoom: 1.12, spin: 1.9, hour: 16.6 },
  { id: 'type0', city: 'l4', x: -0.2, y: 0.02, zoom: 1.1, spin: 2.7, hour: 9.6 },
  { id: 'type1', city: 'l8', x: 0.2, y: 0.02, zoom: 1.08, spin: 3.7, hour: 13 },
  { id: 'type2', city: 'l10', x: -0.18, y: -0.04, zoom: 1.02, spin: 4.8, hour: 18.4 },
  { id: 'type3', city: 'l12', x: 0.16, y: -0.06, zoom: 0.9, spin: 6.283, hour: 20.4 },
  { id: 'worlds', city: 'l9', x: -0.2, y: 0, zoom: 1.12, spin: 6.75, hour: 9.6 },
  { id: 'end', city: 'l9', x: 0.2, y: 0, zoom: 1.0, spin: 7.2, hour: 16.8 },
] as const;

const FAQ: [string, string][] = [
  ['Is this my real activity?', 'Yes. With a server token, Gitopolis reads GitHub’s own contribution calendar. Without one it counts the public commits, pull requests and issues GitHub search can see, and tells you so on the city.'],
  ['Can I see private work?', 'Only as an anonymous total, and only if you chose to show private contributions on your GitHub profile. Gitopolis never sees names, code or repositories you keep private.'],
  ['Do weekends off hurt my city?', 'No. Five active days a week earns full marks, and an idle Saturday or Sunday never breaks your rhythm.'],
  ['What happens if I stop for a while?', 'Quiet days become gardens. Nothing decays, nothing is taken away, and coming back earns a small bonus.'],
  ['Does a higher level mean a better developer?', 'No. It is a game about habits. Plenty of excellent work never appears on GitHub.'],
  ['Do I need an account?', 'No. Type a username and start walking.'],
];

function useChapter() {
  const [active, setActive] = useState(0), still = useStill(), tops = useRef<number[]>([]), rig = useRef<Required<Framing>>({ x: 0.2, y: 0.02, zoom: 1, spin: 0, tilt: 0 }), last = useRef(0), narrow = useRef(false);
  useEffect(() => {
    const measure = () => { narrow.current = innerWidth < 900; tops.current = CHAPTERS.map((c) => { const e = document.getElementById(c.id)!; return e.getBoundingClientRect().top + scrollY; }); on(); };
    let t: ReturnType<typeof setTimeout>, cur = 0;
    const on = () => { const y = scrollY + innerHeight * 0.55; let i = 0; tops.current.forEach((q, k) => { if (y >= q) i = k; }); if (i !== cur) { cur = i; clearTimeout(t); t = setTimeout(() => setActive(i), 140); } };
    measure(); const ro = new ResizeObserver(measure); ro.observe(document.body); addEventListener('scroll', on, { passive: true }); return () => { ro.disconnect(); removeEventListener('scroll', on); clearTimeout(t); };
  }, []);
  const drive = useCallback((): Framing => {
    const now = performance.now(), dt = Math.min(0.05, (now - last.current) / 1000); last.current = now; const t = tops.current, r = rig.current, y = scrollY; if (!t.length) return r;
    let i = 0; while (i < t.length - 2 && y >= t[i + 1]) i++; const k = Math.min(1, Math.max(0, (y - t[i]) / (t[i + 1] - t[i] || 1))), e = k * k * (3 - 2 * k), a = CHAPTERS[i], b = CHAPTERS[i + 1], f = still ? 1 : 1 - Math.exp(-5.5 * dt);
    for (const p of ['x', 'y', 'zoom', 'spin'] as const) { let to = a[p] + (b[p] - a[p]) * e; if (narrow.current) to = p === 'x' ? 0 : p === 'y' ? (i === 0 ? 0.03 - 0.2 * e : -0.17) : p === 'zoom' ? to * 1.05 : to; r[p] += (to - r[p]) * f; }
    r.spin += 0; return r;
  }, [still]);
  return { active, drive };
}

function Copy({ id, side, children, tall }: { id: string; side: 'left' | 'right'; children: React.ReactNode; tall?: boolean }) {
  return <section id={id} className={`relative flex min-h-[125svh] items-end px-4 pb-[16svh] md:items-center md:px-[6vw] md:pb-0 ${tall ? 'md:min-h-[150svh]' : ''} ${side === 'right' ? 'md:justify-end' : ''}`}><div className="slab w-full max-w-[440px] p-6 md:p-7">{children}</div></section>;
}

export default function Landing() {
  const theme = useApp((s) => s.theme), still = useStill(), { active, drive } = useChapter(), [count, setCount] = useState(12), tier = tierOf(count);
  useEffect(() => { resetSession(); const s = useApp.getState(), keep = { hour: s.hour, cycle: s.cycle, weather: s.weather, season: s.season, labels: s.labels }; s.set({ cycle: false, weather: 'clear', labels: false }); return () => s.set(keep); }, []);
  useEffect(() => { const o = { h: useApp.getState().hour }, tw = gsap.to(o, { h: CHAPTERS[active].hour, duration: still ? 0 : 1.4, onUpdate: () => useApp.setState({ hour: o.h }) }); return () => { tw.kill(); }; }, [active, still]);
  const which = CHAPTERS[active].city;
  const specs = useMemo(() => { const data = which === 'burst' || which === 'steady' ? thousand(which) : levelDataset(+which.slice(1)); return [{ id: 'main', data, analysis: analyse(data) }]; }, [which]);
  const steady = useMemo(() => analyse(thousand('steady')), []), burst = useMemo(() => analyse(thousand('burst')), []);

  return (
    <>
      <div className="fixed inset-0 bg-sky" style={{ height: '100lvh' }}><Stage className="h-full w-full" specs={specs} interactive={false} scrollDriven={drive} label="A miniature 3D city that grows as you scroll. Simulated preview data." /></div>
      <header className="fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 md:p-4"><div className="slab-thin px-3 py-1.5"><Brand /></div><div className="flex gap-2"><nav aria-label="Main" className="flex gap-2 max-lg:hidden"><Link className="plot plot-sm" href="/compare">Compare</Link><Link className="plot plot-sm" href="/laboratory">Laboratory</Link><Link className="plot plot-sm" href="/methodology">How it works</Link></nav><ThemeSwitch compact /></div></header>
      <main className="relative z-10">
        <section id="hero" className="flex min-h-[100svh] flex-col justify-between px-4 pt-24 pb-8 md:justify-center md:pt-0 md:px-[6vw] md:pb-0">
          <h1 className="carved max-w-[11ch] text-[clamp(2.7rem,6.3vw,6rem)]">Your code has built more than repositories.</h1>
          <div className="slab mt-9 max-w-[480px] p-5 md:p-6"><p className="mb-4 text-[17px] leading-snug">A year of GitHub becomes a city you can walk through. Every active day raises a building. Steady weeks raise everything else.</p><SearchForm /></div>
        </section>

        <Copy id="plot" side="left" tall>
          <h2 className="text-4xl">One day, one plot</h2><p className="mt-3">Each date of your year owns a piece of land. What you contributed that day decides what stands on it. A day off stays a garden.</p>
          <div className="mt-4 h-64 overflow-hidden rounded-xl bg-[color-mix(in_srgb,var(--sky)_45%,var(--face))]"><BuildingPreview count={count} theme={theme} still={still} /></div>
          <div className="mt-4"><Range label="Contributions in one day" min={0} max={150} value={count} show={count === 150 ? '150+' : String(count)} onChange={setCount} /></div><p className="mt-1 font-black" aria-live="polite">{tier[theme]}</p>
        </Copy>

        <Copy id="burst" side="right"><h2 className="text-4xl">A thousand contributions in three days</h2><p className="mt-3">Three magnificent towers, alone in a field. No bridge crew, no railway, no one to share the view with.</p><p className="num mt-4 text-lg font-black">Level {burst.civ.level}, {burst.civ.def.name}</p><p className="text-sm text-soft">Simulated. Score {burst.score.total} of 100.</p></Copy>
        <Copy id="steady" side="left"><h2 className="text-4xl">The same thousand, spread over {steady.score.stats.activeDays} days</h2><p className="mt-3">Smaller buildings, and a whole civilization around them. The bridges, the station, the library and the arcology all come from showing up.</p><p className="num mt-4 text-lg font-black">Level {steady.civ.level}, {steady.civ.def.name}</p><p className="text-sm text-soft">Simulated. Score {steady.score.total} of 100.</p><Link href="/laboratory" className="plot plot-sun mt-5 mb-1">Try your own rhythm</Link></Copy>

        <Copy id="type0" side="right"><h2 className="text-4xl">Type 0, the ground you start on</h2><p className="mt-3">Footpaths turn into streets. A village becomes a township, then a city with a railway of its own. Levels one to five are within reach of any few good months.</p></Copy>
        <Copy id="type1" side="left"><h2 className="text-4xl">Type I, a planet in balance</h2><p className="mt-3">Clean energy, research domes and one great arcology over the river. Levels six to eight ask for a steady year, never a perfect one.</p></Copy>
        <Copy id="type2" side="right"><h2 className="text-4xl">Type II, off the ground</h2><p className="mt-3">Two sustained years and the gardens float. An elevator climbs from the plaza to a ring in orbit.</p></Copy>
        <Copy id="type3" side="left"><h2 className="text-4xl">Type III, all your years at once</h2><p className="mt-3">Every sustained year becomes a world of its own, joined to this one by bridges of light. This is long dedication made visible.</p></Copy>

        <Copy id="worlds" side="right"><h2 className="text-4xl">Two worlds, one history</h2><p className="mt-3">Terra builds with timber, glass and living trees. Sakura builds with sweeping roofs, paper light and blossom. Switch at any time: your dates, streets and levels stay exactly where they are.</p><div className="mt-5 pb-1"><ThemeSwitch /></div></Copy>

        <section id="end" className="px-4 pb-16 md:px-[6vw]">
          <div className="grid gap-10 pt-[30svh] lg:grid-cols-[minmax(0,560px)_1fr]">
            <div className="space-y-12">
              <div className="slab p-6 md:p-7"><h2 className="text-4xl">Walk it, film it, post it</h2><p className="mt-3">Fly over your year in one continuous shot, or stroll the riverside at eye level. Replay the whole year in thirty seconds and save the film. Then send a card of your city to LinkedIn, X or anywhere else.</p><div className="mt-5"><SearchForm /></div></div>
              <div className="slab p-6 md:p-7"><h2 className="text-3xl">Questions</h2><div className="mt-3 divide-y-2 divide-dim">{FAQ.map(([q, a]) => <details key={q} className="py-3"><summary className="font-black">{q}</summary><p className="mt-2">{a}</p></details>)}</div></div>
              <footer className="slab-thin flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4"><Brand /><nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-1 font-bold underline-offset-4 [&>a:hover]:underline"><Link href="/compare">Compare</Link><Link href="/laboratory">Laboratory</Link><Link href="/methodology">How it works</Link><Link href="/settings">Settings</Link><Link href="/observatory">Observatory</Link><a href={REPO_URL}>Source</a></nav></footer>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
