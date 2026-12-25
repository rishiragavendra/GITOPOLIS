'use client';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { live } from '@/engine/render/CityLayer';
import { MONTHS, prettyDate } from '@/lib/calendar/dates';
import { useApp } from '@/stores/app';
import type { Dataset } from '@/types';

/** The year as a skyline. Drag along it to travel, or press play to watch the city grow from real days. */
export default function Timeline({ data }: { data: Dataset }) {
  const { day, playing, speed, set } = useApp(), n = data.days.length, at = day ?? n - 1;
  const months = useMemo(() => { const m: { i: number; name: string }[] = []; data.days.forEach((d, i) => { if (i === 0 || d.date.endsWith('-01')) m.push({ i, name: MONTHS[+d.date.slice(5, 7) - 1].slice(0, 3) }); }); return m; }, [data]);
  const bars = useMemo(() => { const max = Math.max(1, ...data.days.map((d) => d.count)); return data.days.map((d, i) => d.count ? <rect key={d.date} x={i + 0.1} width={0.8} y={40 - 4 - 34 * Math.sqrt(d.count / max)} height={4 + 34 * Math.sqrt(d.count / max)} /> : null); }, [data]);
  const sum = useMemo(() => { const out: number[] = []; for (const d of data.days) out.push((out[out.length - 1] ?? 0) + d.count); return out; }, [data]);
  const play = () => { if (playing) return set({ playing: false }); const from = day === null || day >= n - 1 ? 0 : day; live.playhead = from; set({ day: from, playing: true, selected: null, landmark: null }); };
  if (!n) return null;
  return (
    <section aria-label="Timeline" className="slab-thin pointer-events-auto flex items-center gap-3 px-3 pt-2 pb-1.5">
      <button className="plot plot-sm plot-sun plot-sq" onClick={play} aria-label={playing ? 'Pause' : 'Watch the city grow'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3 text-[13px] leading-tight font-bold"><span className="truncate">{prettyDate(data.days[at].date)}</span><span className="num shrink-0">{sum[at].toLocaleString('en')}<span className="max-sm:hidden"> contributions so far</span></span></div>
        <div className="relative mt-1 h-9">
          <svg viewBox={`0 0 ${n} 40`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden><g fill="var(--dim)" stroke="var(--turf)" strokeWidth="0.12">{bars}</g><g fill="var(--bar)" style={{ clipPath: `inset(0 ${100 - ((at + 1) / n) * 100}% 0 0)` }}>{bars}</g><rect y="39" width={n} height="1" fill="var(--soil)" /></svg>
          <span aria-hidden className="pointer-events-none absolute -top-0.5 bottom-0 w-[3px] rounded bg-accent" style={{ left: `calc(${((at + 0.5) / n) * 100}% - 1.5px)` }} />
          <input type="range" min={0} max={n - 1} value={at} aria-label="Date" aria-valuetext={`${prettyDate(data.days[at].date)}, ${data.days[at].count} contributions`} className="absolute inset-0 h-full opacity-0" onChange={(e) => { const v = +e.target.value; live.playhead = v; set({ day: v >= n - 1 ? null : v, playing: false }); }} />
        </div>
        <div className="relative h-4 text-[11px] font-bold text-soft" aria-hidden>{months.map((m, i) => <span key={m.i} className={`absolute ${i % 2 ? 'max-sm:hidden' : ''}`} style={{ left: `${(m.i / n) * 100}%` }}>{m.name}</span>)}</div>
      </div>
      <button className="quiet num text-sm" onClick={() => set({ speed: speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 0.5 : 1 })} aria-label={`Playback speed ${speed} times. Change speed`}>{speed}×</button>
      {day !== null && <button className="quiet grid w-10 place-items-center" aria-label="Back to the finished city" onClick={() => set({ day: null, playing: false })}><RotateCcw size={18} /></button>}
    </section>
  );
}
