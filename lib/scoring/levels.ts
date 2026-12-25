import type { Score } from './score';

export interface LevelDef {
  level: number;
  type: 0 | 1 | 2 | 3;
  name: string;
  blurb: string;
  unlocks: string;
  score: number;
  activeDays: number;
  activeMonths: number;
  /** Years (this one included) that reached SUSTAINED_SCORE. */
  sustainedYears: number;
}

export const TYPE_NAMES = ['Type 0, Terrestrial origins', 'Type I, Planetary', 'Type II, Stellar', 'Type III, Galactic'] as const;
export const SUSTAINED_SCORE = 55;

/** Tune progression here. Tests in tests/unit/scoring.test.ts pin the behaviour that matters. */
export const LEVELS: LevelDef[] = [
  { level: 1, type: 0, name: 'The Settlement', blurb: 'A few roofs beside the river, joined by footpaths.', unlocks: 'Footpaths and first homes', score: 0, activeDays: 0, activeMonths: 0, sustainedYears: 0 },
  { level: 2, type: 0, name: 'The Village', blurb: 'Gardens fill in and the first bridge crosses the water.', unlocks: 'Bridges, boats and gardens', score: 8, activeDays: 3, activeMonths: 1, sustainedYears: 0 },
  { level: 3, type: 0, name: 'The Township', blurb: 'Paved roads, lamps and the first traffic.', unlocks: 'Paved roads, street lamps and cars', score: 18, activeDays: 8, activeMonths: 1, sustainedYears: 0 },
  { level: 4, type: 0, name: 'The City', blurb: 'A railway arrives and the central plaza opens.', unlocks: 'Railway, station and central plaza', score: 30, activeDays: 20, activeMonths: 2, sustainedYears: 0 },
  { level: 5, type: 0, name: 'The Metropolis', blurb: 'A dense skyline gathers round its first great landmark.', unlocks: 'Museum and founding landmark', score: 43, activeDays: 40, activeMonths: 3, sustainedYears: 0 },
  { level: 6, type: 1, name: 'The Sustainable Civilization', blurb: 'Clean energy runs the whole city.', unlocks: 'Clean energy fields', score: 55, activeDays: 70, activeMonths: 5, sustainedYears: 0 },
  { level: 7, type: 1, name: 'The Technological Civilization', blurb: 'Research domes open and quiet drones share the sky.', unlocks: 'Research campus and sky transit', score: 66, activeDays: 100, activeMonths: 7, sustainedYears: 0 },
  { level: 8, type: 1, name: 'The Planetary Civilization', blurb: 'One great arcology rises over the river.', unlocks: 'Grand arcology', score: 77, activeDays: 130, activeMonths: 9, sustainedYears: 0 },
  { level: 9, type: 2, name: 'The Stellar Frontier', blurb: 'The ground lets go. Gardens and observatories float.', unlocks: 'Floating gardens and observatory', score: 80, activeDays: 150, activeMonths: 10, sustainedYears: 2 },
  { level: 10, type: 2, name: 'The Stellar Civilization', blurb: 'An elevator climbs from the plaza to an orbital ring.', unlocks: 'Orbital elevator and ring', score: 86, activeDays: 180, activeMonths: 11, sustainedYears: 2 },
  { level: 11, type: 3, name: 'The Galactic Network', blurb: 'Your years become worlds, joined by bridges of light.', unlocks: 'Worlds from earlier years', score: 74, activeDays: 140, activeMonths: 10, sustainedYears: 3 },
  { level: 12, type: 3, name: 'The Galactic Legacy', blurb: 'Five steady years. A constellation of everything you built.', unlocks: 'The legacy constellation', score: 74, activeDays: 140, activeMonths: 10, sustainedYears: 5 },
];

export interface Requirement { label: string; have: number; need: number; met: boolean }

export function requirementsFor(def: LevelDef, score: Score, sustainedYears: number): Requirement[] {
  const all: Requirement[] = [
    { label: 'Civilization score', have: score.total, need: def.score, met: score.total >= def.score },
    { label: 'Active days', have: score.stats.activeDays, need: def.activeDays, met: score.stats.activeDays >= def.activeDays },
    { label: 'Active months', have: score.stats.activeMonths, need: def.activeMonths, met: score.stats.activeMonths >= def.activeMonths },
    { label: 'Sustained years', have: sustainedYears, need: def.sustainedYears, met: sustainedYears >= def.sustainedYears },
  ];
  return all.filter((r) => r.need > 0);
}

export interface Civilization {
  level: number;
  def: LevelDef;
  next: LevelDef | null;
  nextRequirements: Requirement[];
  /** 0–1 towards the next level: the furthest-behind requirement decides. */
  progress: number;
  sustainedYears: number;
}

/** `sustainedYears` counts earlier sustained years; the year on show is added here when it qualifies. */
export function classify(score: Score, earlierSustainedYears = 0): Civilization {
  const sustainedYears = earlierSustainedYears + (score.total >= SUSTAINED_SCORE ? 1 : 0);
  let level = 1;
  for (const def of LEVELS) if (requirementsFor(def, score, sustainedYears).every((r) => r.met)) level = def.level;
  const next = LEVELS[level] ?? null;
  const nextRequirements = next ? requirementsFor(next, score, sustainedYears) : [];
  const progress = next ? Math.min(...nextRequirements.map((r) => Math.min(1, r.have / r.need))) : 1;
  return { level, def: LEVELS[level - 1], next, nextRequirements, progress, sustainedYears };
}
