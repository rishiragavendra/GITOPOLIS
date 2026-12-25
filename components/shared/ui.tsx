'use client';
import Link from 'next/link';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useApp } from '@/stores/app';

export function Mark({ size = 30 }: { size?: number }) {
  // one plot: turf, soil and a first building
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><path d="M16 12 30 19 16 26 2 19Z" fill="var(--turf)" /><path d="M2 19 16 26V31L2 24Z" fill="var(--soil)" /><path d="M30 19 16 26V31L30 24Z" fill="var(--deep)" /><path d="M10 8 16 11V22L10 19Z" fill="var(--face)" /><path d="M22 8 16 11V22L22 19Z" fill="var(--dim)" /><path d="M16 1 24 7.4 16 11.4 8 7.4Z" fill="var(--accent)" /></svg>;
}
export const Brand = ({ className = '' }: { className?: string }) => <Link href="/" className={`display inline-flex items-center gap-2 text-xl ${className}`}><Mark />Gitopolis</Link>;

export function ThemeSwitch({ compact }: { compact?: boolean }) {
  const theme = useApp((s) => s.theme), set = useApp((s) => s.set);
  return (
    <div role="radiogroup" aria-label="World theme" className="flex gap-1.5">
      {(['terra', 'sakura'] as const).map((t) => (
        <button key={t} role="radio" aria-checked={theme === t} className="plot plot-sm" onClick={() => set({ theme: t })}>
          <span aria-hidden className="h-3.5 w-3.5 rounded-[4px]" style={{ background: t === 'terra' ? '#6cb43a' : '#ff8fb1', boxShadow: `0 3px 0 ${t === 'terra' ? '#a65a33' : '#b23a48'}` }} />
          <span className={compact ? 'max-sm:sr-only' : ''}>{t === 'terra' ? 'Terra' : 'Sakura'}</span>
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={`overflow-visible bg-transparent ${wide ? 'w-[980px]' : 'w-[520px]'}`}>
      {open && <div className="slab"><div className="scroll max-h-[calc(100svh-90px)] rounded-[16px]"><header className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-face px-5 pt-4 pb-2"><h2 id={id} className="text-2xl">{title}</h2><button className="quiet grid w-10 place-items-center" onClick={onClose} aria-label="Close"><X size={20} /></button></header><div className="px-5 pb-6">{children}</div></div></div>}
    </dialog>
  );
}
export function Range({ label, value, min, max, step = 1, onChange, show }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string }) {
  return <label className="block w-full"><span className="flex justify-between gap-3 text-sm font-bold"><span>{label}</span><span className="num">{show ?? value}</span></span><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(+e.target.value)} /></label>;
}
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center justify-between gap-4 py-1.5"><span><span className="font-bold">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>;
}
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string }[]; onChange: (v: T) => void }) {
  return <fieldset><legend className="mb-1.5 text-sm font-bold">{label}</legend><div className="flex flex-wrap gap-x-1.5 gap-y-3 pb-1.5">{options.map((o) => <button key={o.id} type="button" className="plot plot-sm plot-dim" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.name}</button>)}</div></fieldset>;
}
