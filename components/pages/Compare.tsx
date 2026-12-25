'use client';
import { useQueries } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Brand, ThemeSwitch } from '@/components/shared/ui';
import { analyse, type Analysis } from '@/lib/analyse';
import { loadDataset } from '@/lib/data/client';
import { thousand } from '@/lib/data/synthetic';
import { GitHubError } from '@/lib/github/errors';
import { parseGitHubLogin } from '@/lib/github/username';
import { TIERS, tierOf } from '@/lib/scoring/tiers';
import { absolute, comparePath } from '@/lib/site';
import { resetSession, useApp } from '@/stores/app';
import type { Dataset } from '@/types';

const Stage = dynamic(() => import('@/engine/render/Stage'), { ssr: false });
const COLOR = ['var(--water)', 'var(--accent)'];

function Row({ label, v, fmt = (n: number) => n.toLocaleString('en'), max }: { label: string; v: [number, number]; fmt?: (n: number) => string; max?: number }) {
  const top = max ?? Math.max(1, ...v);
  return <tr className="border-t-2 border-dim"><th scope="row" className="py-2 pr-3 text-left align-top text-[15px] font-bold">{label}</th>{v.map((n, i) => <td key={i} className="w-[34%] py-2 pl-2 align-top"><span className="num font-black">{fmt(n)}</span><span aria-hidden className="mt-1 block h-2 rounded-r-[4px]" style={{ width: `${Math.max(2, (n / top) * 100)}%`, background: COLOR[i] }} /></td>)}</tr>;
}

export default function Compare() {
  const q = useSearchParams(), [names, setNames] = useState<[string, string]>([q.get('a') ?? '', q.get('b') ?? '']), [pair, setPair] = useState<[string, string] | null>(() => { const a = parseGitHubLogin(q.get('a') ?? ''), b = parseGitHubLogin(q.get('b') ?? ''); return a && b ? [a, b] : null; }), [err, setErr] = useState(''), [solo, setSolo] = useState<number | null>(null), [copied, setCopied] = useState(false), [open, setOpen] = useState(true);
  const theme = useApp((s) => s.theme);
  useEffect(() => { resetSession(); return () => resetSession(); }, []);
  useEffect(() => { queueMicrotask(() => { if (innerWidth < 900) setSolo(0); }); }, []);
  const res = useQueries({ queries: (pair ?? []).map((user) => ({ queryKey: ['dataset', user.toLowerCase(), null, null, null], queryFn: ({ signal }: { signal: AbortSignal }) => loadDataset({ user }, signal) })) });
  const real = pair && res.length === 2 && res.every((r) => r.data) ? res.map((r) => r.data!) : null, key = real?.map((d) => d.profile.login + d.fetchedAt).join();
  const sample = useMemo(() => [thousand('burst'), thousand('steady')], []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` identifies the pair; the array itself is new on every render
  const both = useMemo<{ data: Dataset; analysis: Analysis }[]>(() => (real ?? sample).map((data) => ({ data, analysis: analyse(data) })), [key, sample]);
  const specs = useMemo(() => both.map((c, i) => ({ id: `city-${i}`, ...c })).filter((_, i) => solo === null || solo === i), [both, solo]);
  const failed = res.find((r) => r.error)?.error, busy = !!pair && !real && !failed, S = both.map((c) => c.analysis.score), metric = (id: string) => S.map((s) => s.metrics.find((m) => m.id === id)!.value) as [number, number], two = <T,>(f: (c: (typeof both)[number]) => T) => both.map(f) as [T, T];
  const submit = (e: React.FormEvent) => { e.preventDefault(); const a = parseGitHubLogin(names[0]), b = parseGitHubLogin(names[1]); if (!a || !b) return setErr('Enter two GitHub usernames.'); setErr(''); setPair([a, b]); history.replaceState(null, '', absolute(comparePath(a, b))); };
  return (
    <main className="fixed inset-0 overflow-hidden bg-sky">
      <Stage key={specs.map((s) => s.id).join()} className="absolute inset-0" specs={specs} framing={solo === null ? { x: open ? 0.155 : 0 } : { y: -0.2 }} label={`Two cities side by side: ${both.map((c) => c.data.profile.name || c.data.profile.login).join(' and ')}`} />
      <header className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-2 p-3 md:p-4 [&>*]:pointer-events-auto"><div className="slab-thin px-3 py-1.5"><Brand /></div><ThemeSwitch compact /></header>
      <section className="slab scroll absolute inset-x-3 bottom-4 max-h-[52svh] p-5 md:top-[84px] md:right-auto md:bottom-auto md:left-4 md:max-h-[calc(100svh-124px)] md:w-[430px]" aria-label="Comparison">
        <div className="flex items-start justify-between gap-2"><h1 className="text-3xl">Two cities, side by side</h1><button className="quiet shrink-0 text-sm" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Fold away' : 'Open'}</button></div>
        {open && <>
          <form onSubmit={submit} noValidate className="mt-3 space-y-3"><div className="grid grid-cols-2 gap-2">{([0, 1] as const).map((i) => <label key={i} className="text-sm font-bold"><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-[3px]" style={{ background: COLOR[i] }} />{i ? 'Second' : 'First'} username<input className="field mt-1" value={names[i]} autoCapitalize="none" spellCheck={false} onChange={(e) => setNames(i ? [names[0], e.target.value] : [e.target.value, names[1]])} /></label>)}</div><div className="flex flex-wrap gap-2 pb-1"><button className="plot plot-sm plot-go" disabled={busy}>{busy ? 'Fetching both cities' : 'Compare'}</button>{real && <button type="button" className="plot plot-sm plot-dim" onClick={() => void navigator.clipboard.writeText(absolute(comparePath(pair![0], pair![1]))).then(() => setCopied(true), () => {})}>{copied ? 'Link copied' : 'Copy link'}</button>}</div></form>
          {(err || failed) && <p role="alert" className="mt-3 font-bold text-accent">{err || (failed instanceof GitHubError ? failed.message : 'One of the cities could not be loaded.')}</p>}
          {!real && !busy && <p className="mt-3 text-[15px]">Shown now: a simulated thousand contributions, made in three days on one side and across the year on the other.</p>}
          <div className="mt-4 flex flex-wrap gap-2 pb-1">{([null, 0, 1] as const).map((i) => <button key={String(i)} className="plot plot-sm plot-dim" aria-pressed={solo === i} onClick={() => setSolo(i)}>{i === null ? 'Both' : both[i].data.profile.name || both[i].data.profile.login}</button>)}</div>
          <table className="mt-3 w-full table-fixed"><thead><tr><td />{both.map((c, i) => <th key={i} scope="col" className="w-[34%] pb-2 pl-2 text-left align-bottom text-[15px] leading-tight font-black break-words"><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-[3px]" style={{ background: COLOR[i] }} />{c.data.profile.name || c.data.profile.login}</th>)}</tr></thead><tbody>
            <tr className="border-t-2 border-dim"><th scope="row" className="py-2 text-left align-top text-[15px]">Civilization</th>{both.map((c, i) => <td key={i} className="py-2 pl-2 align-top text-[15px] leading-tight"><b>Level {c.analysis.civ.level}</b><br />{c.analysis.civ.def.name}</td>)}</tr>
            <Row label="Score" v={two((c) => c.analysis.score.total)} max={100} /><Row label="Contributions" v={two((c) => c.data.total)} /><Row label="Active days" v={two((c) => c.analysis.score.stats.activeDays)} /><Row label="Weekly rhythm" v={metric('weekly')} max={100} fmt={(n) => `${Math.round(n)}%`} /><Row label="Monthly stability" v={metric('monthly')} max={100} fmt={(n) => `${Math.round(n)}%`} /><Row label="Longest streak" v={two((c) => c.analysis.score.stats.longestStreak)} fmt={(n) => `${n} days`} />
            {TIERS.slice(1).map((t) => { const v = two((c) => c.data.days.filter((d) => tierOf(d.count).tier === t.tier).length); return v[0] + v[1] ? <Row key={t.tier} label={t[theme]} v={v} /> : null; })}
          </tbody></table>
          <p className="mt-3 text-[13px] text-soft">Two different rhythms, not a contest. Activity on GitHub says nothing about who is the better developer.</p>
        </>}
      </section>
    </main>
  );
}
