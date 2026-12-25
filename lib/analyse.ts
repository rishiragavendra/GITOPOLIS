import type { Dataset } from '@/types';
import { computeAchievements } from './scoring/achievements';
import { classify } from './scoring/levels';
import { computeScore } from './scoring/score';

/** One dataset in, everything the interface and the world need out. Pure, so it can be memoised. */
export function analyse(data: Dataset) {
  const score = computeScore(data.days);
  const year = data.range.year ?? +data.range.to.slice(0, 4);
  const earlier = data.history.filter((h) => h.year < year);
  const civ = classify(score, earlier.filter((h) => h.sustained).length);
  return { score, civ, achievements: computeAchievements(data, score, civ), earlier };
}
export type Analysis = ReturnType<typeof analyse>;
