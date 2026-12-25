'use client';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { Choice, Range, Toggle } from '@/components/shared/ui';
import { buildPlots, U, V } from '@/engine/gen/layout';
import { seedFor } from '@/engine/gen/world';
import { mainCity } from '@/engine/render/CityLayer';
import type { Analysis } from '@/lib/analyse';
import { MONTHS, prettyDate, weekday } from '@/lib/calendar/dates';
import { SOURCE_LABEL } from '@/lib/data/client';
import { insights } from '@/lib/scoring/achievements';
import { TYPE_NAMES } from '@/lib/scoring/levels';
import { METRICS, WEIGHTS } from '@/lib/scoring/score';
import { TIERS, tierOf } from '@/lib/scoring/tiers';
import { type CameraMode, type Season, useApp, type Weather } from '@/stores/app';
import type { Dataset } from '@/types';
import { Columns, Meter } from './charts';
import { AchievementIcon } from './icons';

export function selectDay(index: number) {
  const p = mainCity()?.city.data.plots.find((q) => q.index === index), s = useApp.getState();
  if (!p) return s.set({ selected: index, landmark: null }); // the flat map has no camera to move
  s.set({ selected: index, landmark: null, mode: ['walk', 'flyover', 'tour'].includes(s.mode) ? 'orbit' : s.mode, focus: { x: p.x, y: p.y, z: p.z, r: Math.max(2.4, p.height * 0.75), at: performance.now() } });
}
export function selectLandmark(id: string) {
  const l = mainCity()?.city.data.landmarks.find((q) => q.id === id); if (!l) return;
  const s = useApp.getState(); s.set({ landmark: id, selected: null, mode: ['walk', 'flyover', 'tour'].includes(s.mode) ? 'orbit' : s.mode, focus: { x: l.x, y: l.y, z: l.z, r: Math.min(26, Math.max(5, l.height * 0.7)), at: performance.now() } });
}

/** The contribution calendar laid out the way the city is. Every square is a day and opens it. */
export function PlanMap({ data }: { data: Dataset }) {
  const { plots, districts } = useMemo(() => buildPlots(data.days, data.range, seedFor(data.profile.login, data.range.from)), [data]), sel = useApp((s) => s.selected), day = useApp((s) => s.day);
  const fill = (t: number) => ['var(--dim)', '34%', '48%', '62%', '74%', '84%', '93%', '100%'][t], col = (t: number) => (t ? `color-mix(in oklab, var(--bar) ${fill(t)}, var(--face))` : 'var(--dim)');
  return (
    <svg viewBox={`0 0 ${U} ${V}`} className="mx-auto block max-h-72 w-full" role="group" aria-label="City map, one square for each day">
      <rect x="69" y="0" width="10" height={V} rx="3" fill="var(--water)" opacity="0.35" />
      {districts.map((d) => d.key && <text key={d.slot} x={d.u + 0.4} y={d.v - 0.9} fontSize="4.1" fontWeight="900" fill="var(--ink)">{MONTHS[d.month].slice(0, 3)}</text>)}
      {plots.map((p, i) => p.date && <rect key={i} x={p.u - 1.65} y={p.v - 1.5} width="3.3" height="3" rx="0.7" fill={p.state === 'future' ? 'none' : day !== null && p.index > day ? 'var(--dim)' : col(p.tier)} stroke={sel === p.index && sel !== null ? 'var(--accent)' : p.state === 'future' ? 'var(--dim)' : 'none'} strokeWidth={sel === p.index ? 0.9 : 0.3} style={{ cursor: p.index >= 0 ? 'pointer' : 'default' }} onClick={() => p.index >= 0 && selectDay(p.index)}><title>{`${prettyDate(p.date)}: ${p.state === 'future' ? 'still to come' : `${p.count} contributions`}`}</title></rect>)}
    </svg>
  );
}

export function Overview({ data, analysis, onYear, name }: { data: Dataset; analysis: Analysis; onYear: (y: number) => void; name: string }) {
  const { score, civ } = analysis, s = score.stats, set = useApp((q) => q.set), names = useApp((q) => q.names);
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[26px]">{civ.def.name}</h2>
        <p className="mt-1 text-sm font-bold text-soft">Level {civ.level} of 12. {TYPE_NAMES[civ.def.type]}{score.provisional ? '. Provisional until 60 days have passed' : ''}</p>
        <p className="mt-2">{civ.def.blurb}</p>
      </div>
      <PlanMap data={data} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {[[data.total.toLocaleString('en'), 'contributions'], [String(s.activeDays), `active days of ${s.elapsed}`], [`${s.longestStreak} ${s.longestStreak === 1 ? 'day' : 'days'}`, 'longest streak'], [`${s.currentStreak} ${s.currentStreak === 1 ? 'day' : 'days'}`, data.range.to > data.days.at(-1)!.date ? 'current streak' : 'streak at the end']].map(([a, b]) => <div key={b} className="flex flex-col-reverse justify-end"><dt className="text-[13px] leading-tight text-soft">{b}</dt><dd className="num text-xl font-black">{a}</dd></div>)}
      </dl>
      {civ.next && <div><h3 className="text-lg">Next: {civ.next.name}</h3><p className="text-sm text-soft">{civ.next.unlocks}.</p>{civ.nextRequirements.map((r) => <Meter key={r.label} label={r.label} value={Math.min(r.have, r.need)} max={r.need} right={r.met ? 'Done' : `${Math.floor(r.have)} of ${r.need}`} />)}</div>}
      <ul className="space-y-1.5 text-[15px]">{insights(data, score).map((t) => <li key={t}>{t}</li>)}</ul>
      {data.years.length > 1 && <label className="block text-sm font-bold">Year<select className="field mt-1" value={data.range.year ?? ''} onChange={(e) => onYear(+e.target.value)}>{data.range.year === null && <option value="">{data.range.label}</option>}{data.years.map((y) => <option key={y}>{y}</option>)}</select></label>}
      <label className="block text-sm font-bold">City name<input className="field mt-1" maxLength={40} value={names[data.profile.login] ?? ''} placeholder={name} onChange={(e) => set({ names: { ...names, [data.profile.login]: e.target.value } })} /></label>
      <div className="text-[13px] leading-snug text-soft"><p className="font-black text-ink">{SOURCE_LABEL[data.source]}</p>{data.notes.map((n) => <p key={n} className="mt-1">{n}</p>)}<p className="mt-1">Last updated {new Date(data.fetchedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.</p></div>
    </div>
  );
}

export function Analytics({ data, analysis }: { data: Dataset; analysis: Analysis }) {
  const { score, earlier } = analysis;
  const c = useMemo(() => {
    const weeks: { label: string; value: number }[] = [], months: { label: string; value: number; tick: string }[] = [], tiers = TIERS.map(() => 0);
    data.days.forEach((d, i) => {
      if (i === 0 || weekday(d.date) === 0) weeks.push({ label: `Week of ${+d.date.slice(8)} ${MONTHS[+d.date.slice(5, 7) - 1].slice(0, 3)}`, value: 0 });
      if (i === 0 || d.date.endsWith('-01')) { const m = MONTHS[+d.date.slice(5, 7) - 1]; months.push({ label: m, value: 0, tick: m[0] }); }
      if (d.count) weeks[weeks.length - 1].value++; months[months.length - 1].value += d.count; tiers[tierOf(d.count).tier]++;
    });
    return { weeks, months, tiers };
  }, [data]);
  const theme = useApp((s) => s.theme), best = score.stats.best;
  return (
    <div className="space-y-6">
      <div><h2 className="text-[26px]">Civilization score</h2><p className="num mt-1 text-4xl font-black">{score.total}<span className="text-lg text-soft"> of 100</span></p><p className="mt-1 text-[15px]">Volume is worth 10 points. Steadiness is worth the other 90.</p></div>
      <div>{score.metrics.map((m) => <Meter key={m.id} label={METRICS[m.id].label} value={m.value} right={`${m.points} of ${WEIGHTS[m.id] * 100} points`} hint={METRICS[m.id].how} />)}{score.resilienceBonus > 0 && <p className="text-sm font-bold">Coming back after a break added {score.resilienceBonus} points.</p>}</div>
      <Columns title="Active days each week" summary={`${score.stats.activeWeeks} weeks with activity. Three days fills a week.`} items={c.weeks} max={7} unit="active days" />
      <Columns title="Contributions each month" summary={best ? `Busiest day: ${prettyDate(best.date)}, ${best.count}` : 'No activity yet'} items={c.months} unit="contributions" />
      <Columns title="Buildings by size" summary={`${score.stats.activeDays} buildings and ${c.tiers[0]} gardens`} items={TIERS.slice(1).map((t) => ({ label: t[theme], value: c.tiers[t.tier], tick: t.max === Infinity ? `${t.min}+` : `${t.min}` }))} unit="buildings" />
      {earlier.length > 0 && <Columns title="Score by year" summary="A year counts as sustained from 55" items={[...earlier].sort((a, b) => a.year - b.year).map((h) => ({ label: String(h.year), value: h.score, tick: `’${String(h.year).slice(2)}` })).concat({ label: data.range.label, value: score.total, tick: data.range.year ? `’${String(data.range.year).slice(2)}` : 'Now' })} max={100} unit="points" />}
      {data.breakdown && <div><h3 className="text-lg">What the count includes</h3><table className="num mt-1 w-full text-[15px]"><tbody>{([['Commits', data.breakdown.commits], ['Pull requests', data.breakdown.pullRequests], ['Issues', data.breakdown.issues], ['Reviews', data.breakdown.reviews], ['Private, unlisted', data.breakdown.restricted]] as const).filter(([, v]) => v).map(([k, v]) => <tr key={k}><td className="py-0.5">{k}</td><td className="text-right">{v.toLocaleString('en')}</td></tr>)}</tbody></table></div>}
      {data.languages.length > 0 && <div><h3 className="text-lg">Repository languages</h3><ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[15px]">{data.languages.map((l) => <li key={l.name}><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-[3px]" style={{ background: l.color }} />{l.name} <span className="num text-soft">{l.repos}</span></li>)}</ul><p className="mt-1 text-[13px] text-soft">A property of repositories, never of a single day.</p></div>}
      <p className="text-[13px] text-soft">The score is a game mechanic. It does not measure skill, productivity or worth. <Link className="font-bold underline" href="/methodology">How it works</Link></p>
    </div>
  );
}

export function Legacy({ analysis }: { analysis: Analysis }) {
  const theme = useApp((s) => s.theme), done = analysis.achievements.filter((a) => a.unlocked), rest = analysis.achievements.filter((a) => !a.unlocked).sort((a, b) => b.have / b.need - a.have / a.need), marks = mainCity()?.city.data.landmarks ?? [];
  return (
    <div className="space-y-6">
      <div><h2 className="text-[26px]">Landmarks</h2><p className="mt-1 text-[15px]">Steady habits raise these. Pick one to visit it.</p><div className="mt-3 flex flex-wrap gap-x-2 gap-y-3 pb-1">{marks.filter((l) => l.id !== 'legacy').map((l) => <button key={l.id} className="plot plot-sm plot-dim" onClick={() => selectLandmark(l.id)}>{l.name}</button>)}</div></div>
      <div><h3 className="text-lg">{done.length} of {analysis.achievements.length} achievements</h3><ul className="mt-2 space-y-3">{done.map((a) => <li key={a.id} className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-sun text-[#33210a] shadow-[0_4px_0_#b0761a]"><AchievementIcon name={a.icon} /></span><span className="leading-snug"><b>{a.name}</b><span className="block text-sm text-soft">{a.description}</span><span className="block text-sm">Reward: {a.reward[theme]}{a.unlockedOn && `, ${prettyDate(a.unlockedOn).replace(/^\w+ /, '')}`}</span></span></li>)}</ul></div>
      <div><h3 className="text-lg">Still ahead</h3><ul className="mt-2 space-y-3">{rest.map((a) => <li key={a.id} className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-dim text-soft"><Lock size={18} aria-hidden /></span><span className="min-w-0 flex-1 leading-snug"><Meter label={a.name} value={a.have} max={a.need} right={`${Math.floor(a.have)} of ${a.need}`} hint={a.description} /></span></li>)}</ul><p className="mt-3 text-[13px] text-soft">There are no countdowns here. Nothing is ever taken away for resting.</p></div>
    </div>
  );
}

const CAMS: { id: CameraMode; name: string; hint: string }[] = [
  { id: 'orbit', name: 'Orbit', hint: 'Drag to turn, scroll to zoom, right-drag to move.' }, { id: 'overview', name: 'Still', hint: 'The classic three-quarter view.' }, { id: 'map', name: 'Map', hint: 'Straight down, like a plan.' },
  { id: 'street', name: 'Street', hint: 'Down on the main road.' }, { id: 'walk', name: 'Walk', hint: 'W A S D or arrows to walk, drag to look. On touch, hold to walk.' }, { id: 'flyover', name: 'Flyover', hint: 'Seven shots in one continuous flight.' }, { id: 'tour', name: 'Tour', hint: 'Visits every landmark and your busiest days.' },
];
export function CameraPanel({ data }: { data: Dataset }) {
  const { mode, set } = useApp(), tall = useMemo(() => data.days.reduce((b, d, i) => (d.count > (data.days[b]?.count ?? 0) ? i : b), 0), [data]);
  return (
    <div className="space-y-4">
      <Choice label="Camera" value={mode} options={CAMS} onChange={(m) => set({ mode: m, selected: null, landmark: null, resetAt: performance.now() })} />
      <p className="text-sm text-soft">{CAMS.find((c) => c.id === mode)!.hint}</p>
      <div className="flex flex-wrap gap-x-2 gap-y-3 pb-1"><button className="plot plot-sm plot-dim" onClick={() => set({ mode: 'orbit', selected: null, landmark: null, resetAt: performance.now() })}>Reset view</button><button className="plot plot-sm plot-dim" disabled={!data.total} onClick={() => selectDay(tall)}>Tallest building</button><button className="plot plot-sm plot-dim" onClick={() => { const l = mainCity()?.city.data.landmarks; if (l?.length) selectLandmark([...l].filter((q) => q.id !== 'legacy' && q.id !== 'elevator').sort((a, b) => b.level - a.level)[0].id); }}>Highest landmark</button></div>
      <label className="block text-sm font-bold">Fly to a month<select className="field mt-1" value="" onChange={(e) => { const d = mainCity()?.city.data.districts[+e.target.value]; if (d) set({ mode: 'orbit', selected: null, landmark: null, focus: { x: d.x, y: d.y, z: d.z, r: 13, at: performance.now() } }); }}><option value="" disabled>Choose a district</option>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
    </div>
  );
}

const HOURS: { h: number; n: string }[] = [{ h: 6.3, n: 'Sunrise' }, { h: 9.6, n: 'Morning' }, { h: 13, n: 'Midday' }, { h: 16.8, n: 'Golden hour' }, { h: 18.6, n: 'Sunset' }, { h: 20, n: 'Blue hour' }, { h: 22.5, n: 'Night' }];
export const clockText = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export function SkyPanel() {
  const s = useApp();
  return (
    <div className="space-y-5">
      <Choice label="Time of day" value={String(HOURS.find((q) => Math.abs(q.h - s.hour) < 0.01)?.h ?? '')} options={HOURS.map((q) => ({ id: String(q.h), name: q.n }))} onChange={(v) => s.set({ hour: +v, cycle: false })} />
      <Range label="Clock" min={0} max={23.9} step={0.1} value={s.hour} show={clockText(s.hour)} onChange={(hour) => s.set({ hour, cycle: false })} />
      <Toggle label="Let time pass" hint="A full day takes about a minute." checked={s.cycle} onChange={(cycle) => s.set({ cycle })} />
      <Choice<Weather> label="Weather" value={s.weather} options={[{ id: 'clear', name: 'Clear' }, { id: 'cloudy', name: 'Cloudy' }, { id: 'rain', name: 'Light rain' }, { id: 'mist', name: 'Mist' }, { id: 'snow', name: 'Snow' }]} onChange={(weather) => s.set({ weather })} />
      <Choice<Season> label="Season" value={s.season} options={[{ id: 'spring', name: 'Spring' }, { id: 'summer', name: 'Summer' }, { id: 'autumn', name: 'Autumn' }, { id: 'winter', name: 'Winter' }]} onChange={(season) => s.set({ season })} />
    </div>
  );
}

export function SettingsPanel({ onRefresh }: { onRefresh?: () => void }) {
  const s = useApp();
  return (
    <div className="space-y-5">
      <Choice label="Graphics" value={s.quality} options={(['auto', 'low', 'medium', 'high', 'ultra'] as const).map((q) => ({ id: q, name: q[0].toUpperCase() + q.slice(1) }))} onChange={(quality) => s.set({ quality })} />
      <Range label="Greenery" min={0.2} max={1.5} step={0.1} value={s.density} show={`${Math.round(s.density * 100)}%`} onChange={(density) => s.set({ density })} />
      <Toggle label="Month names" checked={s.labels} onChange={(labels) => s.set({ labels })} />
      <Toggle label="Turn slowly when idle" checked={s.autoRotate} onChange={(autoRotate) => s.set({ autoRotate })} />
      <Choice label="Motion" value={s.reducedMotion === null ? 'system' : s.reducedMotion ? 'less' : 'full'} options={[{ id: 'system', name: 'Follow system' }, { id: 'full', name: 'Full' }, { id: 'less', name: 'Reduced' }]} onChange={(m) => s.set({ reducedMotion: m === 'system' ? null : m === 'less' })} />
      <Toggle label="Sound" hint="Water, wind and birds or bells, synthesised in your browser." checked={s.sound} onChange={(sound) => s.set({ sound })} />
      {s.sound && <><Range label="Master volume" min={0} max={1} step={0.05} value={s.master} show={`${Math.round(s.master * 100)}%`} onChange={(master) => s.set({ master })} /><Range label="Ambience" min={0} max={1} step={0.05} value={s.ambience} show={`${Math.round(s.ambience * 100)}%`} onChange={(ambience) => s.set({ ambience })} /></>}
      <Toggle label="Performance readout" checked={s.diagnostics} onChange={(diagnostics) => s.set({ diagnostics })} />
      {onRefresh && <button className="plot plot-sm plot-dim" onClick={onRefresh}>Refresh from GitHub</button>}
    </div>
  );
}
