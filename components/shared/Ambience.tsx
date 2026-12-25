'use client';
import { useEffect, useRef } from 'react';
import { useApp } from '@/stores/app';

/** Water, wind, birds and bells, all synthesised here. No recordings, nothing to license. Off until asked for. */
class Synth {
  ctx = new AudioContext(); out = this.ctx.createGain(); bed = this.ctx.createGain(); timer: ReturnType<typeof setTimeout> | null = null; theme = 'terra';
  constructor() {
    this.out.gain.value = 0; this.bed.connect(this.out).connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 6, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { b = 0.985 * b + 0.15 * (Math.random() * 2 - 1); d[i] = b; }
    for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[len - 4000 + i] * (1 - i / 4000);
    const layer = (freq: number, q: number, gain: number, rate: number, depth: number) => { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = 6 - 4000 / this.ctx.sampleRate; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = this.ctx.createGain(); g.gain.value = gain; const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg).connect(g.gain); l.start(); s.connect(f).connect(g).connect(this.bed); s.start(); };
    layer(900, 0.6, 0.3, 0.23, 0.08); layer(2600, 1.1, 0.12, 0.6, 0.05); layer(260, 0.5, 0.42, 0.07, 0.24);
    this.call();
  }
  private tone(f: number, t: number, dur: number, g: number, type: OscillatorType = 'sine', bend = 1) { const o = this.ctx.createOscillator(), a = this.ctx.createGain(), p = this.ctx.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * bend, t + dur * 0.6); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a).connect(p).connect(this.bed); o.start(t); o.stop(t + dur + 0.05); }
  private call() {
    const t = this.ctx.currentTime + 0.05;
    if (this.theme === 'terra') { const n = 2 + Math.floor(Math.random() * 4), f = 2300 + Math.random() * 1500; for (let i = 0; i < n; i++) this.tone(f * (1 + 0.08 * (i % 2)), t + i * 0.13, 0.1, 0.028, 'sine', 1.35 - Math.random() * 0.6); }
    else { const f = [523.25, 587.33, 698.46, 783.99, 880][Math.floor(Math.random() * 5)]; for (const [m, g] of [[1, 0.06], [2.76, 0.022], [5.4, 0.008]]) this.tone(f * m, t, 3.6 / Math.sqrt(m), g); }
    this.timer = setTimeout(() => this.call(), 2600 + Math.random() * 5200);
  }
  level(master: number, amb: number) { this.out.gain.setTargetAtTime(master, this.ctx.currentTime, 0.4); this.bed.gain.setTargetAtTime(amb, this.ctx.currentTime, 0.4); }
  stop() { if (this.timer) clearTimeout(this.timer); this.level(0, 0); setTimeout(() => void this.ctx.close(), 900); }
}

export default function Ambience() {
  const { sound, master, ambience, theme } = useApp(), ref = useRef<Synth | null>(null);
  useEffect(() => {
    if (!sound) return; let gone = false;
    const start = () => { if (!gone && !ref.current) { ref.current = new Synth(); const s = useApp.getState(); ref.current.theme = s.theme; ref.current.level(s.master, s.ambience); } };
    // Browsers only allow sound after a gesture. Turning it on is one; a remembered setting waits for the next.
    if (navigator.userActivation?.hasBeenActive) start(); else addEventListener('pointerdown', start, { once: true });
    const vis = () => { const c = ref.current?.ctx; if (c) void (document.hidden ? c.suspend() : c.resume()); }; document.addEventListener('visibilitychange', vis);
    return () => { gone = true; removeEventListener('pointerdown', start); document.removeEventListener('visibilitychange', vis); ref.current?.stop(); ref.current = null; };
  }, [sound]);
  useEffect(() => { if (ref.current) { ref.current.theme = theme; ref.current.level(master, ambience); } }, [master, ambience, theme]);
  return null;
}
