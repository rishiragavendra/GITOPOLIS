'use client';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Season, Weather } from '@/engine/render/materials';
import type { ThemeId } from '@/types';

export type Quality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type CameraMode = 'orbit' | 'overview' | 'map' | 'street' | 'walk' | 'flyover' | 'tour';
export type { Season, Weather };

interface Settings {
  theme: ThemeId; quality: Quality; hour: number; cycle: boolean; weather: Weather; season: Season; labels: boolean; density: number;
  reducedMotion: boolean | null; // null follows the system
  sound: boolean; master: number; ambience: number; autoRotate: boolean; diagnostics: boolean; names: Record<string, string>; celebrated: Record<string, string[]>;
}
interface Session {
  mode: CameraMode; selected: number | null; landmark: string | null; district: number | null;
  day: number | null; // null shows the finished range
  playing: boolean; speed: number; focus: { x: number; y: number; z: number; r: number; at: number } | null; resetAt: number; sharePose: number;
}
interface Actions { set: (p: Partial<Settings & Session>) => void }
export type AppState = Settings & Session & Actions;

export const DEFAULTS: Settings = {
  theme: 'terra', quality: 'auto', hour: 9.6, cycle: false, weather: 'clear', season: 'spring', labels: false, density: 1, reducedMotion: null,
  sound: false, master: 0.6, ambience: 0.8, autoRotate: true, diagnostics: false, names: {}, celebrated: {},
};
const session: Session = { mode: 'orbit', selected: null, landmark: null, district: null, day: null, playing: false, speed: 1, focus: null, resetAt: 0, sharePose: 0 };

export const useApp = create<AppState>()(persist((set) => ({ ...DEFAULTS, ...session, set: (p) => set(p) }), {
  name: 'gitopolis', version: 1, storage: createJSONStorage(() => localStorage), skipHydration: true,
  partialize: (s) => Object.fromEntries((Object.keys(DEFAULTS) as (keyof Settings)[]).map((k) => [k, s[k]])),
}));
export const resetSession = () => { useApp.setState(session); };
