import { applyCredits, InsufficientCredits } from "../economy/credits";
import { DuesError, newAccount, payDues, resolveMissedCycle } from "../economy/dues";
import type { Rules } from "../economy/rules";
import { statusScore, TIERS, tierIndex } from "../economy/tiers";
import { createRng, deriveSeed } from "./rng";
import { ALL_TACTICS, makeStrategy, strategyLabel } from "./strategies";
import type { Action, Rng, SimAccount, Strategy, StrategySpec, Response } from "./types";

export type PopulationGroup = { spec: StrategySpec; count: number };

export type SimConfig = {
  rules: Rules;
  population: PopulationGroup[];
  days: number;
  seed: number;
};

// Per-day snapshot. Arrays are indexed by member id. Tier is an index into TIERS.
export type DaySnapshot = {
  day: number;
  scores: number[];
  tiers: number[];
  streaks: number[];
  credits: number[];
};

export type ResetEvent = { member: number; day: number; scoreLost: number; tierAtReset: number; streakLost: number };

export type SimResult = {
  config: SimConfig;
  members: { id: number; strategy: string }[];
  days: DaySnapshot[];
  resets: ResetEvent[];
  firstSovereignDay: (number | null)[];
  spentOnDues: number[];
  spentOnUnlocks: number[];
  invalidActions: number;
};

// The 7 strategies. forgetful is listed twice (p = 0.1 and p = 0.25) for PREREG Q2;
// equalMix gives each of those half a share so the 7 strategies stay equal.
export const DEFAULT_MIX: StrategySpec[] = [
  { kind: "minimumPayer" },
  { kind: "maxPayer" },
  { kind: "forgetful", p: 0.1 },
  { kind: "forgetful", p: 0.25 },
  { kind: "lateRiser" },
  { kind: "quitter", p: 0.1 },
  { kind: "unlockHunter" },
  { kind: "random" },
];
const MIX_WEIGHTS = [2, 2, 1, 1, 2, 2, 2, 2];

function weightedMix(total: number, specs: StrategySpec[], weights: number[]): PopulationGroup[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const counts = weights.map((w) => Math.floor((total * w) / sum));
  let left = total - counts.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % counts.length, left--) counts[i]++;
  return specs.map((spec, i) => ({ spec, count: counts[i] }));
}

// The pre-registered population (docs/PREREG.md). Do not change.
export function equalMix(total: number): PopulationGroup[] {
  return weightedMix(total, DEFAULT_MIX, MIX_WEIGHTS);
}

// Exploratory population: the 7 strategies plus two that react to the rules and tactics.
// Not part of the pre-registration.
export const RESPONSIVE_MIX: StrategySpec[] = [
  ...DEFAULT_MIX,
  { kind: "climber" },
  { kind: "nudgeable", p: 0.25, tactics: ALL_TACTICS },
];
const RESPONSIVE_WEIGHTS = [...MIX_WEIGHTS, 2, 2];

export function responsiveMix(total: number, tactics = ALL_TACTICS, response?: Response): PopulationGroup[] {
  const specs = RESPONSIVE_MIX.map((s) => (s.kind === "nudgeable" ? { ...s, tactics, ...(response ? { response } : {}) } : s));
  return weightedMix(total, specs, RESPONSIVE_WEIGHTS);
}

export type PopulationKind = "fixed" | "responsive";

export function populationFor(kind: PopulationKind, total: number): PopulationGroup[] {
  return kind === "responsive" ? responsiveMix(total) : equalMix(total);
}

// Each day, for every member in id order:
//  1. a missed deadline resets the streak (recorded as a ResetEvent if a streak was lost),
//  2. the member checks in (+checkinReward; every simulated member checks in daily),
//  3. the strategy picks one action, which is applied with the economy rules.
// An action the rules reject (e.g. paying outside the window) is counted and treated as a skip.
export function runSimulation(config: SimConfig): SimResult {
  const { rules, population, days, seed } = config;

  const strategies: Strategy[] = [];
  const members: SimResult["members"] = [];
  for (const group of population) {
    const strategy = makeStrategy(group.spec, rules);
    for (let i = 0; i < group.count; i++) {
      members.push({ id: members.length, strategy: strategyLabel(group.spec) });
      strategies.push(strategy);
    }
  }

  const n = members.length;
  const accounts: SimAccount[] = members.map(() => ({ ...newAccount(0, rules), resets: 0 }));
  const rngs: Rng[] = members.map((m) => createRng(deriveSeed(seed, m.id)));
  const result: SimResult = {
    config,
    members,
    days: [],
    resets: [],
    firstSovereignDay: Array(n).fill(null),
    spentOnDues: Array(n).fill(0),
    spentOnUnlocks: Array(n).fill(0),
    invalidActions: 0,
  };
  const sovereign = TIERS.length - 1;

  for (let day = 1; day <= days; day++) {
    for (let i = 0; i < n; i++) {
      const before = accounts[i];
      let a: SimAccount = { ...resolveMissedCycle(before, day, rules), resets: before.resets };
      if (a.streak < before.streak) {
        a.resets += 1;
        result.resets.push({
          member: i,
          day,
          scoreLost:
            statusScore(before.totalDuesThisStreak, before.streak, rules) -
            statusScore(a.totalDuesThisStreak, a.streak, rules),
          tierAtReset: tierIndex(before.tier),
          streakLost: before.streak, // length of the streak that was broken
        });
      }

      a = { ...a, credits: applyCredits(a.credits, rules.checkinReward) };

      const action: Action = strategies[i](a, day, rngs[i]);
      try {
        if (action.kind === "pay") {
          a = { ...payDues(a, action.amount, day, rules), resets: a.resets };
          result.spentOnDues[i] += action.amount;
        } else if (action.kind === "unlock") {
          const cost = Math.max(0, Math.floor(action.gaps)) * rules.unlockCostPerGap;
          a = { ...a, credits: applyCredits(a.credits, -cost) };
          result.spentOnUnlocks[i] += cost;
        }
      } catch (e) {
        if (e instanceof DuesError || e instanceof InsufficientCredits) result.invalidActions++;
        else throw e;
      }

      if (result.firstSovereignDay[i] === null && tierIndex(a.tier) === sovereign) result.firstSovereignDay[i] = day;
      accounts[i] = a;
    }

    result.days.push({
      day,
      scores: accounts.map((a) => statusScore(a.totalDuesThisStreak, a.streak, rules)),
      tiers: accounts.map((a) => tierIndex(a.tier)),
      streaks: accounts.map((a) => a.streak),
      credits: accounts.map((a) => a.credits),
    });
  }
  return result;
}
