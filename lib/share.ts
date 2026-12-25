import type { Analysis } from './analyse';
import { SOURCE_LABEL } from './data/client';
import { TYPE_NAMES } from './scoring/levels';
import type { Dataset, ThemeId } from '@/types';

export type CardShape = 'wide' | 'square';
const SIZE: Record<CardShape, [number, number]> = { wide: [1200, 627], square: [1080, 1080] };

const loadImage = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; setTimeout(() => ok(null), 5000); });
export const synthetic = (d: Dataset) => d.source === 'demo' || d.source === 'lab';

/** A share card painted from the frame that is on screen right now. */
export async function drawCard(o: { stage: HTMLCanvasElement | null; data: Dataset; analysis: Analysis; theme: ThemeId; name: string; shape: CardShape }): Promise<HTMLCanvasElement> {
  const [W, H] = SIZE[o.shape], c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!, t = o.theme === 'terra';
  const css = getComputedStyle(document.documentElement), body = css.getPropertyValue('--font-zen'), disp = css.getPropertyValue(t ? '--font-terra' : '--font-sakura');
  const K = t ? { sky: '#6ec8ef', face: '#fbfef1', ink: '#0f3d30', soft: '#3f6656', turf: '#6cb43a', soil: '#a65a33' } : { sky: '#8fc2f7', face: '#fffafa', ink: '#3a2145', soft: '#6f5377', turf: '#ff9dbb', soil: '#b23a48' };
  await document.fonts.ready;
  x.fillStyle = K.sky; x.fillRect(0, 0, W, H);
  const slabH = o.shape === 'wide' ? 176 : 290, picH = H - slabH + 34;
  if (o.stage) { const sw = o.stage.width, sh = o.stage.height, k = Math.max(W / sw, picH / sh), w = W / k, h = picH / k; x.drawImage(o.stage, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, W, picH); }
  const y = H - slabH - 26, band = (yy: number, hh: number, col: string) => { x.fillStyle = col; x.beginPath(); x.roundRect(28, yy, W - 56, hh, 22); x.fill(); };
  band(y + 18, slabH, K.soil); band(y + 8, slabH, K.turf); band(y, slabH, K.face);
  const av = o.data.profile.avatarUrl ? await loadImage(o.data.profile.avatarUrl) : null; let left = 58; const ay = y + 28;
  if (av) { x.save(); x.beginPath(); x.roundRect(left, ay, 84, 84, 20); x.clip(); x.drawImage(av, left, ay, 84, 84); x.restore(); left += 104; }
  const fit = (s: string, font: (px: number) => string, px: number, max: number) => { x.font = font(px); while (x.measureText(s).width > max && px > 14) x.font = font(--px); return s; };
  const D = (p: number) => `400 ${p}px ${disp}`, B = (w: number) => (p: number) => `${w} ${p}px ${body}`, wide = o.shape === 'wide', textMax = wide ? 470 : W - left - 60;
  x.textBaseline = 'alphabetic'; x.fillStyle = K.ink; x.fillText(fit(o.name, D, 40, textMax), left, ay + 38);
  x.fillStyle = K.soft; x.fillText(fit(`Level ${o.analysis.civ.level}, ${o.analysis.civ.def.name}`, B(900), 22, textMax), left, ay + 70); x.fillText(fit(`${synthetic(o.data) ? SOURCE_LABEL[o.data.source] : `@${o.data.profile.login}`}, ${o.data.range.label}`, B(700), 19, textMax), left, ay + 97);
  const s = o.analysis.score, stats: [string, string][] = [[o.data.total.toLocaleString('en'), 'contributions'], [String(s.stats.activeDays), 'active days'], [`${Math.round(s.metrics.find((m) => m.id === 'weekly')!.value)}%`, 'weekly rhythm']];
  const sx = wide ? 672 : 58, sy = wide ? ay : ay + 122, gap = (W - 58 - sx) / 3;
  stats.forEach(([a, b], i) => { x.fillStyle = K.ink; x.fillText(fit(a, D, 42, gap - 12), sx + i * gap, sy + 40); x.fillStyle = K.soft; x.fillText(fit(b, B(700), 19, gap - 10), sx + i * gap, sy + 70); });
  x.fillStyle = K.ink; x.font = D(24); x.textAlign = 'right'; x.fillText('Gitopolis', W - 58, y + slabH - 22); x.textAlign = 'left'; x.fillStyle = K.soft; x.font = B(700)(17); x.fillText(wide ? 'Every commit builds your world.' : 'Every commit builds your world. Every day shapes it.', wide ? sx : 58, y + slabH - 23);
  return c;
}

export function caption(d: Dataset, a: Analysis, url: string) {
  const s = a.score.stats, kind = TYPE_NAMES[a.civ.def.type].split(',')[0];
  if (synthetic(d)) return `I have been experimenting with a simulated city in Gitopolis: level ${a.civ.level}, ${a.civ.def.name}. ${url}`;
  return [`My ${d.range.label} on GitHub is now a living 3D city.`, '', `${d.total.toLocaleString('en')} contributions across ${s.activeDays} active days built a level ${a.civ.level} world: ${a.civ.def.name} (${kind}).`, '', 'The part I like: one huge weekend raises one tall tower, but steady weeks build the bridges, the railway and everything in between.', '', `See yours: ${url}`, '', '#GitHub #BuildInPublic #Gitopolis'].join('\n');
}

export const NETWORKS: { id: string; name: string; href: (text: string, url: string) => string }[] = [
  { id: 'linkedin', name: 'LinkedIn', href: (t) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(t)}` },
  { id: 'x', name: 'X', href: (t) => `https://x.com/intent/post?text=${encodeURIComponent(short(t))}` },
  { id: 'whatsapp', name: 'WhatsApp', href: (t) => `https://wa.me/?text=${encodeURIComponent(t)}` },
  { id: 'facebook', name: 'Facebook', href: (_, u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
  { id: 'reddit', name: 'Reddit', href: (t, u) => `https://www.reddit.com/submit?url=${encodeURIComponent(u)}&title=${encodeURIComponent(t.split('\n')[0])}` },
  { id: 'telegram', name: 'Telegram', href: (t, u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t.replace(u, '').trim())}` },
  { id: 'threads', name: 'Threads', href: (t) => `https://www.threads.net/intent/post?text=${encodeURIComponent(t.slice(0, 490))}` },
];
/** X counts links as 23 characters and stops at 280. */
function short(t: string) { const url = t.match(/https?:\/\/\S+/)?.[0] ?? '', lines = t.split('\n').filter(Boolean), head = `${lines[0]} ${lines[1] ?? ''}`.replace(url, ''); return `${head.slice(0, 250 - Math.min(url.length, 24))} ${url}`; }

export const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('capture'))), 'image/png'));
export function download(blob: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
export const toCsv = (d: Dataset) => ['date,contributions', ...d.days.map((x) => `${x.date},${x.count}`)].join('\n');
export const toJson = (d: Dataset, a: Analysis) => JSON.stringify({ generator: 'Gitopolis', source: d.source, synthetic: synthetic(d), login: d.profile.login, range: d.range, total: d.total, score: a.score, civilization: { level: a.civ.level, name: a.civ.def.name, type: a.civ.def.type }, fetchedAt: d.fetchedAt, notes: d.notes }, null, 2);

export const videoType = () => (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function' ? null : ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) ?? null);
export function record(canvas: HTMLCanvasElement) {
  const type = videoType()!, chunks: Blob[] = [], stream = canvas.captureStream(30), r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12_000_000 });
  r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; r.start(1000);
  return { ext: type.includes('mp4') ? 'mp4' : 'webm', stop: () => new Promise<Blob>((ok) => { r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); ok(new Blob(chunks, { type: type.split(';')[0] })); }; if (r.state !== 'inactive') r.stop(); }) };
}
