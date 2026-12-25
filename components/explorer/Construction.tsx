'use client';
import { Check } from 'lucide-react';

export type Step = 'validate' | 'retrieve' | 'analyse' | 'generate' | 'build';
const STEPS: { id: Step; label: string }[] = [
  { id: 'validate', label: 'Checking the profile name' }, { id: 'retrieve', label: 'Fetching contribution history from GitHub' }, { id: 'analyse', label: 'Reading your rhythm and scoring it' }, { id: 'generate', label: 'Shaping land, streets and buildings' }, { id: 'build', label: 'Raising the city' },
];
/** Every line reflects something that is really happening. Unknown durations get a moving bar, never a made-up percentage. */
export default function Construction({ step, who, onCancel }: { step: Step; who: string; onCancel: () => void }) {
  const at = STEPS.findIndex((s) => s.id === step);
  return (
    <div className="slab w-[min(420px,calc(100vw-32px))] overflow-hidden" role="status" aria-live="polite">
      <div className="p-6"><h1 className="text-3xl">Building {who}</h1><ol className="mt-4 space-y-2">{STEPS.map((s, i) => <li key={s.id} className={`flex items-center gap-3 ${i > at ? 'text-soft' : 'font-bold'}`}><span className={`grid h-6 w-6 place-items-center rounded-[6px] ${i < at ? 'bg-turf text-[#12300a]' : i === at ? 'digging' : 'bg-dim'}`}>{i < at && <Check size={16} aria-label="done" />}</span>{s.label}</li>)}</ol><button className="plot plot-sm mt-5 plot-dim" onClick={onCancel}>Cancel</button></div>
      <div className="digging h-3" aria-hidden />
    </div>
  );
}
