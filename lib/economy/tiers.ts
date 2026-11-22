import { STREAK_MULTIPLIER_PER_STREAK } from "./constants";

export const TIERS = ["Commoner", "Gentry", "Aristocrat", "Elite", "Sovereign"] as const;
export type Tier = (typeof TIERS)[number];

// Lowest score that reaches each tier. Index matches TIERS.
const TIER_FLOORS: readonly number[] = [0, 50, 150, 350, 750];

export function statusScore(totalDuesThisStreak: number, streak: number): number {
  return totalDuesThisStreak * (1 + STREAK_MULTIPLIER_PER_STREAK * streak);
}

export function tierForScore(score: number): Tier {
  let index = 0;
  for (let i = 0; i < TIER_FLOORS.length; i++) {
    if (score >= TIER_FLOORS[i]) index = i;
  }
  return TIERS[index];
}

export function tierIndex(tier: Tier): number {
  return TIERS.indexOf(tier);
}

export function isTier(value: string): value is Tier {
  return (TIERS as readonly string[]).includes(value);
}

// The next tier up and how many status points it takes to reach it. Null at Sovereign.
export function nextTier(score: number): { tier: Tier; pointsNeeded: number } | null {
  const i = tierIndex(tierForScore(score));
  if (i >= TIERS.length - 1) return null;
  return { tier: TIERS[i + 1], pointsNeeded: Math.ceil(TIER_FLOORS[i + 1] - score) };
}
