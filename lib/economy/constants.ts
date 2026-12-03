// Game rules from CLAUDE.md. This is the default rule set the Game uses.
// Change them here only, and update CLAUDE.md too. The Lab passes a different
// `Rules` object (see rules.ts) instead of editing this file.

export const STARTING_CREDITS = 100;
export const CHECKIN_REWARD = 10;

export const DUES_CYCLE_DAYS = 3;
export const MIN_DUES = 20;

export const UNLOCK_COST_PER_GAP = 30;
export const STREAK_MULTIPLIER_PER_STREAK = 0.25;

// Lowest status score that reaches each tier, Commoner to Sovereign.
export const TIER_FLOORS: readonly number[] = [0, 50, 150, 350, 750];
