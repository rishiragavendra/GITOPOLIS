import { ImageResponse } from 'next/og';
import { analyse } from '@/lib/analyse';
import { allow, clientKey, fail } from '@/lib/server/http';
import { getDataset } from '@/lib/server/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Link preview: the real year as an isometric model, drawn without a GPU. */
export async function GET(req: Request) {
  if (!allow(`og:${clientKey(req)}`, 30)) return fail(429, 'rate_limited', 'Too many requests.');
  const q = new URL(req.url).searchParams; let who = 'Gitopolis', line = 'Your GitHub year as a living city', stats = '', counts: number[] = [];
  try { const d = await getDataset(q), a = analyse(d); who = d.profile.name || d.profile.login; line = `Level ${a.civ.level}, ${a.civ.def.name}`; stats = `${d.total.toLocaleString('en')} contributions, ${a.score.stats.activeDays} active days in ${d.range.label}`; counts = d.days.map((x) => x.count); } catch { /* a generic card still beats a broken preview */ }
  const s: string[] = [], P = (x: number, z: number, y = 0) => `${(600 + (x - z) * 20).toFixed(1)},${(74 + (x + z) * 10 - y).toFixed(1)}`, poly = (p: string[], f: string) => s.push(`<polygon points="${p.join(' ')}" fill="${f}"/>`);
  const N = 20, M = 19; poly([P(0, M), P(N, M), P(N, M, -46), P(0, M, -46)], '#a65a33'); poly([P(N, 0), P(N, M), P(N, M, -46), P(N, 0, -46)], '#7b3f22'); poly([P(0, 0), P(N, 0), P(N, M), P(0, M)], '#79bf40');
  for (let z = 0; z < M; z++) for (let x = 0; x < N; x++) { const c = counts[z * N + x] ?? 0; if (!c) { if ((x * 73 + z * 151 + x * z * 7) % 5 < 2) { const [a, b] = P(x + 0.5, z + 0.5).split(',').map(Number); s.push(`<circle cx="${a}" cy="${b - 7}" r="8" fill="#4f9a3a"/>`); } continue; } const h = 12 + 16 * Math.log2(1 + Math.min(c, 250)), i = 0.16, a = x + i, b = x + 1 - i, e = z + i, f = z + 1 - i; poly([P(a, f), P(b, f), P(b, f, h), P(a, f, h)], '#fbf3e0'); poly([P(b, e), P(b, f), P(b, f, h), P(b, e, h)], '#dcc9a2'); poly([P(a, e, h), P(b, e, h), P(b, f, h), P(a, f, h)], '#e4572e'); }
  const svg = `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="560" viewBox="0 0 1200 560">${s.join('')}</svg>`).toString('base64')}`;
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', background: '#6ec8ef', position: 'relative' }}>
    {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
    <img src={svg} width={1200} height={560} style={{ position: 'absolute', top: -20, left: 0 }} />
    <div style={{ position: 'absolute', left: 40, right: 40, bottom: 34, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '22px 34px', background: '#fbfef1', borderRadius: 22, color: '#0f3d30', boxShadow: '0 8px 0 #6cb43a, 0 20px 0 #a65a33' }}><div style={{ display: 'flex', flexDirection: 'column' }}><div style={{ fontSize: 46, fontWeight: 700 }}>{who}</div><div style={{ fontSize: 27 }}>{line}</div></div><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}><div style={{ fontSize: 34, fontWeight: 700 }}>Gitopolis</div><div style={{ fontSize: 23 }}>{stats}</div></div></div>
  </div>, { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' } });
}
