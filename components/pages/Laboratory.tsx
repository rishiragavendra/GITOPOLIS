'use client';
import { FlaskConical } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import Explorer from '@/components/explorer/Explorer';
import { Range } from '@/components/shared/ui';
import { earlierYears, type LabPattern, patternDays, syntheticDataset, thousand } from '@/lib/data/synthetic';
import { analyse } from '@/lib/analyse';

const START: LabPattern = { perDay: 6, daysPerWeek: 4, weeks: 40, breakWeeks: 4, burst: 0.2 };
export default function Laboratory() {
  const [p, setP] = useState(START), [years, setYears] = useState(0), [fixed, setFixed] = useState<'burst' | 'steady' | null>(null), dp = useDeferredValue(p), dy = useDeferredValue(years);
  const data = useMemo(() => {
    if (fixed) return thousand(fixed); const y = new Date().getUTCFullYear() - 1;
    return syntheticDataset({ source: 'lab', login: 'laboratory', name: 'Your experiment', days: patternDays(dp, `${y}-01-01`, `${y}-12-31`), label: String(y), year: y, history: earlierYears(dy, y, 'lab'), notes: ['You made this with the sliders. It is not a real GitHub account.'] });
  }, [dp, dy, fixed]);
  const now = useMemo(() => analyse(data), [data]), a = useMemo(() => analyse(thousand('burst')), []), b = useMemo(() => analyse(thousand('steady')), []);
  const up = (k: keyof LabPattern) => (v: number) => { setFixed(null); setP((o) => ({ ...o, [k]: v })); };
  return (
    <Explorer dataset={data} title="Laboratory city" lead={{ name: 'Rhythm', icon: FlaskConical, node: (
      <div className="space-y-4">
        <div><h2 className="text-[26px]">Laboratory</h2><p className="mt-1 text-[15px]">Shape a year and watch its city answer. This is a simulation, not GitHub history.</p></div>
        <p className="num rounded-xl bg-dim px-3 py-2 font-black">Level {now.civ.level}, {now.civ.def.name}<span className="block text-sm font-bold text-soft">Score {now.score.total}. {data.total.toLocaleString('en')} contributions, {now.score.stats.activeDays} active days</span></p>
        <Range label="Contributions on an active day" min={1} max={60} value={p.perDay} onChange={up('perDay')} />
        <Range label="Active days a week" min={0} max={7} value={p.daysPerWeek} onChange={up('daysPerWeek')} />
        <Range label="Weeks" min={0} max={53} value={p.weeks} onChange={up('weeks')} />
        <Range label="A break in the middle" min={0} max={26} value={p.breakWeeks} show={p.breakWeeks ? `${p.breakWeeks} weeks` : 'None'} onChange={up('breakWeeks')} />
        <Range label="Spread" min={0} max={1} step={0.05} value={p.burst} show={p.burst < 0.15 ? 'Even' : p.burst < 0.6 ? 'Uneven' : p.burst < 0.99 ? 'Bursts' : 'Three days'} onChange={up('burst')} />
        <Range label="Steady years before this one" min={0} max={6} value={years} onChange={(v) => { setFixed(null); setYears(v); }} />
        <div><h3 className="text-lg">The same thousand, twice</h3><p className="mt-1 text-sm">Both of these made exactly 1,000 contributions in a year.</p>
          <div className="mt-2 grid gap-3 pb-1">{([['burst', 'In three days', a], ['steady', `Over ${b.score.stats.activeDays} days`, b]] as const).map(([k, n, r]) => <button key={k} className="plot plot-sm justify-between! plot-dim text-left" aria-pressed={fixed === k} onClick={() => setFixed(k)}><span>{n}</span><span className="num">Level {r.civ.level}</span></button>)}</div></div>
      </div>) }} />
  );
}
