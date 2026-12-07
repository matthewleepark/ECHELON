import {
  CHECKIN_REWARD,
  DUES_CYCLE_DAYS,
  MIN_DUES,
  STARTING_CREDITS,
  STREAK_MULTIPLIER_PER_STREAK,
  TIER_FLOORS,
  UNLOCK_COST_PER_GAP,
} from "./constants";

// One full set of economy parameters. Every economy function takes an optional
// `rules` argument that defaults to DEFAULT_RULES, so the Game uses constants.ts
// and the Lab can compare other parameter sets without editing it.
export type Rules = {
  startingCredits: number;
  checkinReward: number;
  duesCycleDays: number;
  minDues: number;
  unlockCostPerGap: number;
  streakMultiplier: number;
  tierFloors: readonly number[]; // five values, Commoner to Sovereign
  // "Fairer club" switches for the Lab. The Game always uses the defaults.
  resetMode: "wipe" | "halve"; // what a missed cycle does to streak and dues total
  streakFreezes: number; // missed cycles forgiven per account (like a streak freeze)
  maxDues: number | null; // largest single payment allowed; null = no cap
};

export const DEFAULT_RULES: Rules = Object.freeze({
  startingCredits: STARTING_CREDITS,
  checkinReward: CHECKIN_REWARD,
  duesCycleDays: DUES_CYCLE_DAYS,
  minDues: MIN_DUES,
  unlockCostPerGap: UNLOCK_COST_PER_GAP,
  streakMultiplier: STREAK_MULTIPLIER_PER_STREAK,
  tierFloors: TIER_FLOORS,
  resetMode: "wipe",
  streakFreezes: 0,
  maxDues: null,
});

export function withRules(overrides: Partial<Rules>): Rules {
  return { ...DEFAULT_RULES, ...overrides };
}
