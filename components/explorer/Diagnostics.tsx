'use client';
import { useEffect, useState } from 'react';
import { metrics } from '@/engine/render/Stage';
import { useApp } from '@/stores/app';
export default function Diagnostics() {
  const on = useApp((s) => s.diagnostics), [m, setM] = useState({ ...metrics });
  useEffect(() => { if (!on) return; const t = setInterval(() => setM({ ...metrics }), 500); return () => clearInterval(t); }, [on]);
  if (!on) return null;
  return <dl data-testid="diagnostics" className="slab-thin num grid grid-cols-[auto_auto] gap-x-3 px-3 py-2 text-[13px] leading-snug">{[['Frames a second', m.fps], ['Frame time', `${m.ms} ms`], ['Draw calls', m.calls], ['Triangles', m.tris.toLocaleString('en')], ['Geometries', m.objects], ['Resolution', m.res], ['Preset', m.preset], ['City built in', `${m.gen} ms`]].map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd className="text-right font-bold">{v}</dd></div>)}</dl>;
}
