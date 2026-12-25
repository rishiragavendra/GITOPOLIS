'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '@/stores/app';
import { buildPlots, U, V } from '../gen/layout';
import { seedFor } from '../gen/world';
import type { CitySpec } from './CityLayer';

/** The same plots in 2D, for browsers without WebGL. Same dates, same places, same counts. */
export default function FlatCity({ specs, label, onPick, onReady }: { specs: CitySpec[]; label: string; onReady?: () => void; onPick?: (r: { city: string; plot: number } | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), theme = useApp((s) => s.theme), day = useApp((s) => s.day), hits = useRef<{ city: string; plot: number; x: number; y: number; h: number; k: number }[]>([]);
  const cities = useMemo(() => specs.map((s) => ({ id: s.id, ...buildPlots(s.data.days, s.data.range, seedFor(s.data.profile.login, s.data.range.from)) })), [specs]);
  useEffect(() => { onReady?.(); }, [onReady]);
  useEffect(() => {
    const c = ref.current!, draw = () => {
      const w = (c.width = c.clientWidth * devicePixelRatio), h = (c.height = c.clientHeight * devicePixelRatio), x = c.getContext('2d')!, t = theme === 'terra'; hits.current = [];
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, t ? '#58b7ea' : '#6b9cf0'); g.addColorStop(1, t ? '#e2f6ee' : '#ffeef3'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      cities.forEach((city, i) => {
        const cw = w / cities.length, k = Math.min(cw / 240, h / 170), ox = cw * (i + 0.5), oy = h * 0.5, P = (a: number, b: number, y = 0): [number, number] => [ox + (a - b) * 0.86 * k, oy + (a + b) * 0.5 * k - y * k];
        const poly = (p: [number, number][], f: string) => { x.fillStyle = f; x.beginPath(); p.forEach((q, j) => (j ? x.lineTo(...q) : x.moveTo(...q))); x.closePath(); x.fill(); }, a = U / 2, b = V / 2;
        poly([P(-a, b), P(a, b), P(a, b, -9), P(-a, b, -9)], t ? '#a65a33' : '#b25843'); poly([P(a, b), P(a, -b), P(a, -b, -9), P(a, b, -9)], t ? '#8d4a2c' : '#96493c'); poly([P(-a, -b), P(a, -b), P(a, b), P(-a, b)], t ? '#7fc244' : '#9fc665'); poly([P(11.5, -b), P(21.5, -b), P(21.5, b), P(11.5, b)], t ? '#35c2cf' : '#5cb6ec');
        for (const p of [...city.plots].sort((m, n) => m.x + m.z - n.x - n.z)) {
          if (p.index < 0) continue; const [sx, sy] = P(p.x, p.z); hits.current.push({ city: city.id, plot: p.index, x: sx, y: sy, h: p.height * k, k });
          if (!p.count || (day !== null && p.index > day)) { if (p.seed % 3 === 0) { x.fillStyle = t ? '#3f9a3a' : '#ff9fbb'; x.beginPath(); x.arc(sx, sy - 2 * k, 1.5 * k, 0, 7); x.fill(); } continue; }
          const r = 1.4, H = p.height * 0.8; poly([P(p.x - r, p.z + r), P(p.x + r, p.z + r), P(p.x + r, p.z + r, H), P(p.x - r, p.z + r, H)], t ? '#f6eedb' : '#fbf3ea'); poly([P(p.x + r, p.z + r), P(p.x + r, p.z - r), P(p.x + r, p.z - r, H), P(p.x + r, p.z + r, H)], t ? '#d8c39a' : '#d9c6bf'); const q = 1.8; poly([P(p.x - q, p.z + q, H), P(p.x + q, p.z + q, H), P(p.x, p.z, H + 1.8)], t ? '#d9693a' : '#47546e'); poly([P(p.x + q, p.z + q, H), P(p.x + q, p.z - q, H), P(p.x, p.z, H + 1.8)], t ? '#b9552c' : '#353f56');
        }
      });
    };
    draw(); const ro = new ResizeObserver(draw); ro.observe(c); return () => ro.disconnect();
  }, [cities, theme, day]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ width: '100%', height: '100%', display: 'block' }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) * devicePixelRatio, y = (e.clientY - r.top) * devicePixelRatio, h = [...hits.current].reverse().find((q) => Math.abs(q.x - x) < 2.4 * q.k && y < q.y + 2 * q.k && y > q.y - q.h - 2 * q.k); onPick?.(h ? { city: h.city, plot: h.plot } : null); }} />;
}
