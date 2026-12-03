// End-of-game debrief, computed entirely in the browser from the finished GameState.

import { PATTERN_IDS, type PatternId } from "@/content/patterns";
import { DEFAULT_RULES } from "../economy/rules";
import type { Tier } from "../economy/tiers";
import { median } from "../sim/metrics";
import { DEFAULT_MIX, runSimulation } from "../sim/runner";
import { STRATEGY_INFO, strategyLabel } from "../sim/strategies";
import { GAME_DAYS, leaderboard, scoreOf, type GameState } from "./game";

export type StrategyComparison = { strategy: string; description: string; medianScore: number; spent: number };

export type Debrief = {
  patternCounts: Record<PatternId, number>;
  totalPressures: number;
  spentOnDues: number;
  spentOnUnlocks: number;
  credits: number;
  score: number;
  tier: Tier;
  rank: number;
  players: number;
  streak: number;
  resets: number;
  comparison: StrategyComparison[];
  closestStrategy: string;
};

// How each Lab strategy does over the same 30 days and default rules (10 simulated players each).
export function strategyBaseline(seed: number): StrategyComparison[] {
  const per = 10;
  const result = runSimulation({
    rules: DEFAULT_RULES,
    population: DEFAULT_MIX.map((spec) => ({ spec, count: per })),
    days: GAME_DAYS,
    seed,
  });
  const last = result.days.at(-1)!;
  return DEFAULT_MIX.map((spec) => {
    const label = strategyLabel(spec);
    const ids = result.members.filter((m) => m.strategy === label).map((m) => m.id);
    const spent = ids.map((id) => result.spentOnDues[id] + result.spentOnUnlocks[id]);
    return {
      strategy: label,
      description: STRATEGY_INFO[spec.kind].replace("probability p", `probability ${spec.p}`),
      medianScore: median(ids.map((id) => last.scores[id])) ?? 0,
      spent: median(spent) ?? 0,
    };
  });
}

export function debrief(state: GameState): Debrief {
  const counts = Object.fromEntries(PATTERN_IDS.map((id) => [id, 0])) as Record<PatternId, number>;
  for (const p of state.pressures) counts[p.patternId]++;
  const board = leaderboard(state);
  const score = scoreOf(state.player);
  const comparison = strategyBaseline(state.seed);
  const closest = comparison.reduce((best, c) =>
    Math.abs(c.medianScore - score) < Math.abs(best.medianScore - score) ? c : best,
  );
  return {
    patternCounts: counts,
    totalPressures: state.pressures.length,
    spentOnDues: state.player.spentOnDues,
    spentOnUnlocks: state.player.spentOnUnlocks,
    credits: state.player.credits,
    score,
    tier: state.player.tier,
    rank: board.findIndex((e) => e.isPlayer) + 1,
    players: board.length,
    streak: state.player.streak,
    resets: state.player.resets,
    comparison,
    closestStrategy: closest.strategy,
  };
}

