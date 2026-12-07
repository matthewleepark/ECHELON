// End-of-game debrief, computed entirely in the browser from the finished GameState.

import { PATTERN_IDS, type PatternId } from "@/content/patterns";
import { applyCredits, InsufficientCredits } from "../economy/credits";
import { DuesError, newAccount, payDues, resolveMissedCycle } from "../economy/dues";
import type { Rules } from "../economy/rules";
import type { Tier } from "../economy/tiers";
import { createRng, deriveSeed } from "../sim/rng";
import type { SimAccount, StrategySpec } from "../sim/types";
import { median } from "../sim/metrics";
import { DEFAULT_MIX, runSimulation } from "../sim/runner";
import { makeStrategy, STRATEGY_INFO, strategyLabel } from "../sim/strategies";
import { GAME_DAYS, leaderboard, rulesOf, scoreOf, type GameState } from "./game";

export type StrategyComparison = { strategy: string; description: string; medianScore: number; spent: number };

// For each tactic: on how many days it fired, and on how many of those days the player
// paid dues (or, for locked profiles, unlocked one) the same day.
export type Reaction = { patternId: PatternId; days: number; paidSameDay: number; unlockedSameDay: number };

// The same 30 days replayed with the player following one fixed rule. Rivals never react
// to the player, so their final scores are unchanged.
export type WhatIf = { strategy: string; score: number; tier: Tier; rank: number; spent: number };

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
  reactions: Reaction[];
  whatIf: WhatIf[];
};

export function reactions(state: GameState): Reaction[] {
  const payDays = new Set(state.actions.filter((a) => a.kind === "pay").map((a) => a.day));
  const unlockDays = new Set(state.actions.filter((a) => a.kind === "unlock").map((a) => a.day));
  return PATTERN_IDS.map((patternId) => {
    const days = [...new Set(state.pressures.filter((p) => p.patternId === patternId).map((p) => p.day))];
    return {
      patternId,
      days: days.length,
      paidSameDay: days.filter((d) => payDays.has(d)).length,
      unlockedSameDay: days.filter((d) => unlockDays.has(d)).length,
    };
  });
}

const WHAT_IF_RULES: StrategySpec[] = [{ kind: "minimumPayer" }, { kind: "lateRiser" }, { kind: "maxPayer" }];

export function whatIf(state: GameState): WhatIf[] {
  const rules = rulesOf(state); // the run's own rules
  const rivalScores = state.rivals.map((r) => scoreOf(r.account, rules));
  return WHAT_IF_RULES.map((spec) => {
    const strategy = makeStrategy(spec, rules);
    let a: SimAccount = { ...newAccount(0, rules), resets: 0 };
    let spent = 0;
    for (let day = 1; day <= GAME_DAYS; day++) {
      const before = a;
      a = { ...resolveMissedCycle(a, day, rules), resets: before.resets };
      a = { ...a, credits: applyCredits(a.credits, rules.checkinReward) };
      const action = strategy(a, day, createRng(deriveSeed(state.seed, 9999, day)));
      try {
        if (action.kind === "pay") {
          a = { ...payDues(a, action.amount, day, rules), resets: a.resets };
          spent += action.amount;
        }
      } catch (e) {
        if (!(e instanceof DuesError || e instanceof InsufficientCredits)) throw e;
      }
    }
    const score = scoreOf(a, rules);
    return {
      strategy: strategyLabel(spec),
      score,
      tier: a.tier,
      rank: 1 + rivalScores.filter((r) => r >= score).length, // ties rank rivals first
      spent,
    };
  });
}

// How each Lab strategy does over the same 30 days and default rules (10 simulated players each).
export function strategyBaseline(seed: number, rules: Rules): StrategyComparison[] {
  const per = 10;
  const result = runSimulation({
    rules,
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
  const score = scoreOf(state.player, rulesOf(state));
  const comparison = strategyBaseline(state.seed, rulesOf(state));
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
    reactions: reactions(state),
    whatIf: whatIf(state),
  };
}

