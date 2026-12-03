import { DEFAULT_RULES, type Rules } from "./rules";

export const TIERS = ["Commoner", "Gentry", "Aristocrat", "Elite", "Sovereign"] as const;
export type Tier = (typeof TIERS)[number];

export function statusScore(totalDuesThisStreak: number, streak: number, rules: Rules = DEFAULT_RULES): number {
  return totalDuesThisStreak * (1 + rules.streakMultiplier * streak);
}

export function tierForScore(score: number, rules: Rules = DEFAULT_RULES): Tier {
  let index = 0;
  for (let i = 0; i < rules.tierFloors.length; i++) {
    if (score >= rules.tierFloors[i]) index = i;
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
export function nextTier(score: number, rules: Rules = DEFAULT_RULES): { tier: Tier; pointsNeeded: number } | null {
  const i = tierIndex(tierForScore(score, rules));
  if (i >= TIERS.length - 1) return null;
  return { tier: TIERS[i + 1], pointsNeeded: Math.ceil(rules.tierFloors[i + 1] - score) };
}
