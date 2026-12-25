'use client';
import { useState } from 'react';
import { SettingsPanel, SkyPanel } from '@/components/explorer/panels';
import { DEFAULTS, useApp } from '@/stores/app';
export default function Settings() {
  const set = useApp((s) => s.set), [done, setDone] = useState('');
  return <div className="grid gap-10 md:grid-cols-2"><section><h2 className="mb-4 text-3xl">Display and sound</h2><SettingsPanel /></section><section><h2 className="mb-4 text-3xl">Sky</h2><SkyPanel /><h2 className="mt-10 mb-3 text-3xl">Saved data</h2><p>Your settings, city names and recent results live in this browser only.</p><div className="mt-4 flex flex-wrap gap-3 pb-1"><button className="plot plot-sm plot-dim" onClick={() => { try { sessionStorage.clear(); } catch { /* blocked */ } setDone('Saved results cleared.'); }}>Clear saved results</button><button className="plot plot-sm plot-dim" onClick={() => { set(DEFAULTS); setDone('Settings restored.'); }}>Restore defaults</button></div><p role="status" className="mt-3 min-h-6 font-bold">{done}</p></section></div>;
}
