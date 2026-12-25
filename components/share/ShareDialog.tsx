'use client';
import { Check, Copy, Download, Film, Send, Share2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/shared/ui';
import { stageCanvas } from '@/engine/render/Stage';
import type { Analysis } from '@/lib/analyse';
import { canvasBlob, caption, type CardShape, download, drawCard, NETWORKS, record, synthetic, toCsv, toJson, videoType } from '@/lib/share';
import { absolute, STATIC } from '@/lib/site';
import { useApp } from '@/stores/app';
import type { Dataset } from '@/types';

type Note = { tone: 'ok' | 'bad'; text: string } | null;
export default function ShareDialog({ open, onClose, data, analysis, name, path }: { open: boolean; onClose: () => void; data: Dataset; analysis: Analysis; name: string; path: string }) {
  const theme = useApp((s) => s.theme), set = useApp((s) => s.set), url = absolute(path);
  const [shape, setShape] = useState<CardShape>('wide'), [img, setImg] = useState<string | null>(null), [text, setText] = useState(''), [note, setNote] = useState<Note>(null), [busy, setBusy] = useState(false), [li, setLi] = useState({ available: false, connected: false });
  const card = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!open) return; let alive = true;
    queueMicrotask(() => { if (alive) { setNote(null); setText((t) => t || sessionStorage.getItem('gitopolis:draft') || caption(data, analysis, url)); sessionStorage.removeItem('gitopolis:draft'); } });
    void drawCard({ stage: stageCanvas(), data, analysis, theme, name, shape }).then((c) => { if (alive) { card.current = c; setImg(c.toDataURL('image/jpeg', 0.86)); } });
    if (!STATIC) fetch('/api/linkedin/status').then((r) => r.json()).then((s) => { if (alive) setLi(s); }).catch(() => {});
    return () => { alive = false; };
  }, [open, data, analysis, theme, name, shape, url]);

  const file = `gitopolis-${data.profile.login}-${data.range.label.replace(/\s+/g, '-')}`;
  const copy = async (s: string, ok: string) => { try { await navigator.clipboard.writeText(s); setNote({ tone: 'ok', text: ok }); return true; } catch { setNote({ tone: 'bad', text: 'The browser blocked copying. Select the text and copy it yourself.' }); return false; } };
  const save = useCallback(async () => { if (card.current) download(await canvasBlob(card.current), `${file}.png`); }, [file]);

  async function direct() {
    if (!li.connected) { sessionStorage.setItem('gitopolis:draft', text); location.href = `/api/linkedin/start?back=${encodeURIComponent(path + (path.includes('?') ? '&' : '?') + 'share=1')}`; return; }
    setBusy(true); setNote(null);
    try {
      const r = await fetch('/api/linkedin/post', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, image: card.current?.toDataURL('image/png') ?? null }) }), b = await r.json();
      if (r.ok) setNote({ tone: 'ok', text: 'Posted to LinkedIn.' }); else { setNote({ tone: 'bad', text: b.error.message }); if (r.status === 401) setLi({ ...li, connected: false }); }
    } catch { setNote({ tone: 'bad', text: 'The server could not be reached. Try again.' }); }
    setBusy(false);
  }
  async function toNetwork(id: string) {
    const n = NETWORKS.find((q) => q.id === id)!; window.open(n.href(text, url), '_blank', 'noopener,noreferrer');
    if (id === 'linkedin') { await save(); await copy(text, 'LinkedIn is open with your caption. Your card was downloaded: add it with the photo button.'); }
  }
  async function native() {
    if (!card.current) return; const f = new File([await canvasBlob(card.current)], `${file}.png`, { type: 'image/png' });
    try { await navigator.share(navigator.canShare?.({ files: [f] }) ? { files: [f], text, title: name } : { text, url, title: name }); } catch { /* closed by the visitor */ }
  }
  function film() {
    const c = stageCanvas(); if (!c || !videoType()) return; onClose(); const r = record(c);
    set({ mode: 'orbit', selected: null, day: 0, playing: true, speed: 1 });
    const stop = useApp.subscribe((s) => { if (!s.playing) { stop(); setTimeout(() => void r.stop().then((b) => download(b, `${file}.${r.ext}`)), 1800); } });
  }

  return (
    <Modal open={open} onClose={onClose} title="Share your city" wide>
      <div className="grid gap-6 md:grid-cols-[1.15fr_1fr]">
        <div>
          <div className="overflow-hidden rounded-xl bg-sky">{img ? <img src={img} alt={`Share card for ${name}`} className="block w-full" /> : <div className="digging aspect-[1200/627]" />}</div>
          <div className="mt-3 flex flex-wrap gap-x-2 gap-y-3 pb-2">
            {(['wide', 'square'] as const).map((s) => <button key={s} className="plot plot-sm plot-dim" aria-pressed={shape === s} onClick={() => setShape(s)}>{s === 'wide' ? 'Wide card' : 'Square card'}</button>)}
            <button className="plot plot-sm plot-dim" onClick={() => void save()}><Download size={16} />Download card</button>
            {videoType() && <button className="plot plot-sm plot-dim" onClick={film}><Film size={16} />Record 30-second film</button>}
          </div>
          <details className="mt-3"><summary className="text-sm font-bold">Export the numbers</summary><div className="mt-2 flex flex-wrap gap-2 pb-2"><button className="plot plot-sm plot-dim" onClick={() => download(new Blob([toCsv(data)], { type: 'text/csv' }), `${file}.csv`)}>Days as CSV</button><button className="plot plot-sm plot-dim" onClick={() => download(new Blob([toJson(data, analysis)], { type: 'application/json' }), `${file}.json`)}>Analysis as JSON</button></div></details>
        </div>
        <div className="flex flex-col gap-3">
          <label className="text-sm font-bold" htmlFor="share-text">Your caption</label>
          <textarea id="share-text" className="field min-h-48 text-[15px] leading-snug" value={text} maxLength={2800} onChange={(e) => setText(e.target.value)} />
          {synthetic(data) && <p className="text-sm text-soft">This city is synthetic. The card says so.</p>}
          {li.available ? <button className="plot plot-go" disabled={busy} onClick={() => void direct()}><Send size={18} />{busy ? 'Posting' : li.connected ? 'Post to LinkedIn now' : 'Connect LinkedIn to post'}</button>
            : <button className="plot plot-go" onClick={() => void toNetwork('linkedin')}><Send size={18} />Post to LinkedIn</button>}
          <div className="grid grid-cols-3 gap-x-2 gap-y-3 pb-1">{NETWORKS.filter((n) => n.id !== 'linkedin').map((n) => <button key={n.id} className="plot plot-sm plot-dim" onClick={() => void toNetwork(n.id)}>{n.name}</button>)}</div>
          <div className="flex flex-wrap gap-2 pb-1"><button className="plot plot-sm plot-dim" onClick={() => void copy(url, 'Link copied.')}><Copy size={16} />Copy link</button>{typeof navigator !== 'undefined' && 'share' in navigator && <button className="plot plot-sm plot-dim" onClick={() => void native()}><Share2 size={16} />More apps</button>}</div>
          <p role="status" aria-live="polite" className={`min-h-6 text-sm font-bold ${note?.tone === 'bad' ? 'text-accent' : ''}`}>{note && <>{note.tone === 'ok' && <Check size={16} className="mr-1 inline" />}{note.text}</>}</p>
        </div>
      </div>
    </Modal>
  );
}
