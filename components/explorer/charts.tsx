'use client';
import { useState } from 'react';

/** One series, one hue. The reading under the pointer replaces the summary line, so nothing covers the bars. */
export function Columns({ title, summary, items, max, height = 84, unit }: { title: string; summary: string; items: { label: string; value: number; tick?: string }[]; max?: number; height?: number; unit: string }) {
  const [hot, setHot] = useState<number | null>(null), top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <figure className="m-0">
      <figcaption className="mb-1"><span className="font-black">{title}</span><span className="num block min-h-5 text-sm text-soft">{hot === null ? summary : `${items[hot].label}: ${items[hot].value.toLocaleString('en')} ${unit}`}</span></figcaption>
      <div className="flex items-end gap-[2px] border-b-2 border-soil" style={{ height }} onPointerLeave={() => setHot(null)}>
        {items.map((it, i) => <div key={i} className="flex h-full min-w-0 flex-1 items-end" onPointerEnter={() => setHot(i)} onPointerDown={() => setHot(i)}><div className="w-full rounded-t-[4px] transition-colors" style={{ height: `${Math.max(it.value ? 3 : 0, (it.value / top) * 100)}%`, background: hot === i ? 'var(--ink)' : 'var(--bar)' }} /></div>)}
      </div>
      <div className="flex gap-[2px] text-[11px] font-bold text-soft" aria-hidden>{items.map((it, i) => <span key={i} className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap">{it.tick ?? ''}</span>)}</div>
      <details className="mt-1 text-sm"><summary className="text-soft">Show as table</summary><table className="num mt-1 w-full"><thead className="sr-only"><tr><th>Period</th><th>{unit}</th></tr></thead><tbody>{items.map((it, i) => <tr key={i}><td className="py-0.5">{it.label}</td><td className="py-0.5 text-right">{it.value.toLocaleString('en')}</td></tr>)}</tbody></table></details>
    </figure>
  );
}
export function Meter({ label, value, right, hint, max = 100 }: { label: string; value: number; right: string; hint?: string; max?: number }) {
  return <div className="py-1.5"><div className="flex justify-between gap-3 text-sm"><span className="font-bold">{label}</span><span className="num">{right}</span></div><div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} className="mt-1 h-2.5 overflow-hidden rounded-[4px] bg-dim"><div className="h-full rounded-r-[4px] bg-bar" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>{hint && <p className="mt-1 text-[13px] leading-snug text-soft">{hint}</p>}</div>;
}
