export interface TierDef { tier: number; min: number; max: number; name: string; terra: string; sakura: string }

export const TIERS: TierDef[] = [
  { tier: 0, min: 0, max: 0, name: 'Open land', terra: 'Meadow garden', sakura: 'Quiet garden' },
  { tier: 1, min: 1, max: 3, name: 'Home', terra: 'Woodland cottage', sakura: 'Minka house' },
  { tier: 2, min: 4, max: 7, name: 'Residence', terra: 'Garden residence', sakura: 'Ryokan inn' },
  { tier: 3, min: 8, max: 15, name: 'Workshop', terra: 'Timber workshop', sakura: 'Merchant house' },
  { tier: 4, min: 16, max: 25, name: 'Mid-rise', terra: 'Terrace commons', sakura: 'Watch pagoda' },
  { tier: 5, min: 26, max: 50, name: 'High-rise', terra: 'Vertical forest', sakura: 'Five-storey pagoda' },
  { tier: 6, min: 51, max: 100, name: 'Skyscraper', terra: 'Sky garden tower', sakura: 'Castle tower' },
  { tier: 7, min: 101, max: Infinity, name: 'Megastructure', terra: 'Supertree arcology', sakura: 'Crystal pagoda' },
];

export const tierOf = (count: number) => TIERS.find((t) => count >= t.min && count <= t.max) ?? TIERS[0];

/** Logarithmic and capped: 10 is clearly taller than 5, 5,000 is no taller than 250. */
export function buildingHeight(count: number) {
  if (count <= 0) return 0;
  return 1.05 + 1.1 * Math.pow(Math.log2(1 + Math.min(count, 250)), 1.5);
}
