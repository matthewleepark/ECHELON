// Replay with the tactics hidden: play the same seed (same rivals, same rules) without any
// pressure tactics, then compare what you spent. Computed in the browser only.

import type { Tier } from "../economy/tiers";
import type { GameState } from "./game";
import { leaderboard, rulesOf, scoreOf } from "./game";

export type RunResult = {
  calm: boolean;
  spentOnDues: number;
  spentOnUnlocks: number;
  score: number;
  tier: Tier;
  rank: number;
  resets: number;
  pressures: number;
};

export function runResult(state: GameState): RunResult {
  const p = state.player;
  return {
    calm: state.calm === true,
    spentOnDues: p.spentOnDues,
    spentOnUnlocks: p.spentOnUnlocks,
    score: Math.round(scoreOf(p, rulesOf(state))),
    tier: p.tier,
    rank: leaderboard(state).findIndex((e) => e.isPlayer) + 1,
    resets: p.resets,
    pressures: state.pressures.length,
  };
}

// Orders two runs of the same seed as "with tactics" and "without", and how much more
// the run with tactics spent on status (negative = it spent less).
export function compareRuns(a: RunResult, b: RunResult) {
  const withTactics = a.calm ? b : a;
  const without = a.calm ? a : b;
  const spent = (r: RunResult) => r.spentOnDues + r.spentOnUnlocks;
  return { withTactics, without, extraSpent: spent(withTactics) - spent(without) };
}
