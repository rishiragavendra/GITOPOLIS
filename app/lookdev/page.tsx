'use client';
import { useEffect, useMemo, useState } from 'react';
import Stage from '@/engine/render/Stage';
import { analyse } from '@/lib/analyse';
import { levelDataset } from '@/lib/data/synthetic';
import { useApp } from '@/stores/app';
export default function P() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { queueMicrotask(() => { const p = new URLSearchParams(location.search); useApp.setState({ theme: (p.get('theme') ?? 'terra') as never, hour: +(p.get('hour') ?? 9.6), season: (p.get('season') ?? 'spring') as never, weather: (p.get('weather') ?? 'clear') as never, mode: (p.get('mode') ?? 'overview') as never, quality: (p.get('q') ?? 'high') as never, autoRotate: false }); setQ(p); }); }, []);
  const specs = useMemo(() => { if (!q) return []; const data = levelDataset(+(q.get('level') ?? 8)); return [{ id: 'a', data, analysis: analyse(data) }]; }, [q]);
  useEffect(() => { const f = q?.get('focus'); if (!f) return; const [x, y, z, r] = f.split(',').map(Number); setTimeout(() => useApp.setState({ focus: { x, y, z, r, at: 1 } }), 2500); }, [q]);
  return q ? <Stage className="fixed inset-0" specs={specs} reveal={false} label="lookdev" onPhase={(p) => { if (p === 'ready') document.title = 'ready'; }} /> : null;
}
