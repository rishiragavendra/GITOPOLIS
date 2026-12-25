'use client';
import { ExternalLink, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { mainCity } from '@/engine/render/CityLayer';
import { MONTHS, prettyDate, weekday } from '@/lib/calendar/dates';
import { synthetic } from '@/lib/share';
import { tierOf } from '@/lib/scoring/tiers';
import { useApp } from '@/stores/app';
import type { Dataset } from '@/types';
import { selectDay } from './panels';

function runAround(data: Dataset, i: number) { if (!data.days[i]?.count) return null; let a = i, b = i; while (data.days[a - 1]?.count) a--; while (data.days[b + 1]?.count) b++; return { length: b - a + 1, nth: i - a + 1 }; }

export default function Inspector({ data }: { data: Dataset }) {
  const { selected, landmark, theme, set } = useApp(), day = selected !== null ? data.days[selected] : null, mark = landmark ? mainCity()?.city.data.landmarks.find((l) => l.id === landmark) : null;
  const close = () => set({ selected: null, landmark: null, resetAt: performance.now(), mode: 'orbit' });
  const run = selected !== null ? runAround(data, selected) : null, tier = day ? tierOf(day.count) : null;
  return (
    <AnimatePresence>
      {(day || mark) && <motion.aside key="inspector" aria-label="Details" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }} className="slab pointer-events-auto w-full p-4 md:w-80">
        <div className="flex items-start justify-between gap-3"><h2 className="text-xl">{day ? (tier!.tier ? tier![theme] : tier!.name) : mark!.name}</h2><button className="quiet -mt-1.5 -mr-1.5 grid w-10 shrink-0 place-items-center" onClick={close} aria-label="Close details"><X size={18} /></button></div>
        {day && tier ? <>
          <p className="font-bold">{prettyDate(day.date)}</p>
          <p className="num mt-2 text-3xl font-black">{day.count.toLocaleString('en')}<span className="text-base font-bold text-soft"> {day.count === 1 ? 'contribution' : 'contributions'}</span></p>
          <p className="mt-2 text-[15px]">{tier.tier === 0 ? 'A day of rest. The land here stays a garden.' : `${tier.name}, size ${tier.tier} of 7. ${run!.length > 1 ? `Day ${run!.nth} of a ${run!.length}-day run.` : 'A single day on its own.'}`}</p>
          <p className="mt-1 text-sm text-soft">Week {Math.floor((+day.date.slice(8) - 1 + weekday(`${day.date.slice(0, 8)}01`)) / 7) + 1} of the {MONTHS[+day.date.slice(5, 7) - 1]} district.</p>
          <div className="mt-3 flex flex-wrap gap-2 pb-1"><button className="plot plot-sm plot-dim" disabled={selected === 0} onClick={() => selectDay(selected! - 1)}>Previous day</button><button className="plot plot-sm plot-dim" disabled={selected === data.days.length - 1} onClick={() => selectDay(selected! + 1)}>Next day</button>{!synthetic(data) && <a className="quiet inline-flex items-center gap-1.5 text-sm underline" target="_blank" rel="noreferrer" href={`https://github.com/${data.profile.login}?tab=overview&from=${day.date}&to=${day.date}`}>This day on GitHub<ExternalLink size={14} aria-hidden /></a>}</div>
        </> : mark && <><p className="font-bold">Unlocked at level {mark.level}</p><p className="mt-2 text-[15px]">{mark.note}</p></>}
      </motion.aside>}
    </AnimatePresence>
  );
}
