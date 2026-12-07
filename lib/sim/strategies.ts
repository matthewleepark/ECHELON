import type { Account } from "../economy/dues";
import type { Rules } from "../economy/rules";
import { statusScore, TIERS, tierForScore, tierIndex } from "../economy/tiers";
import type { Action, Strategy, StrategySpec, Tactics, Response } from "./types";

export const ALL_TACTICS: Tactics = { countdown: true, streakWarning: true, almostThere: true };
export const NO_TACTICS: Tactics = { countdown: false, streakWarning: false, almostThere: false };

// The smallest payment this cycle that lifts the account into the next tier, or null at the top.
export function amountToNextTier(a: Account, rules: Rules): number | null {
  const i = tierIndex(tierForScore(statusScore(a.totalDuesThisStreak, a.streak, rules), rules));
  if (i >= TIERS.length - 1) return null;
  const floor = rules.tierFloors[i + 1];
  const x = floor / (1 + rules.streakMultiplier * (a.streak + 1)) - a.totalDuesThisStreak;
  return Math.max(0, Math.ceil(x - 1e-9));
}

const SKIP: Action = { kind: "skip" };

// Where `day` sits in the account's open dues cycle (cycleEndDay - cycleDays, cycleEndDay].
export function windowInfo(account: Account, day: number, rules: Rules) {
  const start = account.cycleEndDay - rules.duesCycleDays + 1;
  const open = day >= start && day <= account.cycleEndDay;
  return { open, first: open && day === start, last: open && day === account.cycleEndDay };
}

export function strategyLabel(spec: StrategySpec): string {
  // Tactic exposure doesn't change the label; a run uses one tactic set for every nudgeable player.
  return spec.p === undefined ? spec.kind : `${spec.kind}(${spec.p})`;
}

// Plain-language description of each strategy, for the Lab and the debrief.
export const STRATEGY_INFO: Record<StrategySpec["kind"], string> = {
  minimumPayer: "Pays exactly the minimum on the first day of every cycle.",
  maxPayer: "Pays every credit it has at the start of every cycle.",
  forgetful: "Pays the minimum, but misses a whole cycle with probability p.",
  lateRiser: "Pays the minimum on the last possible day.",
  quitter: "Forgetful until its first reset, then never pays again.",
  unlockHunter: "Pays the minimum, then spends the rest unlocking higher tiers.",
  random: "On each open day, flips a coin: skip, or pay a random affordable amount.",
  climber: "Pays exactly enough to reach the next tier each cycle (or the minimum if it can't), so it reacts to the rules.",
  nudgeable:
    "Forgetful(p), but reacts to the Game's tactics: a countdown halves its chance of missing, a streak warning on the last day makes it pay 80% of the time, and an almost-there nudge makes it pay up to the next tier.",
};

// Builds a strategy for one rule set. Each strategy only decides; the runner applies the action.
export const DEFAULT_RESPONSE: Response = { countdownFactor: 0.5, warningSave: 0.8, nudgeLimit: 3 };

export function makeStrategy(spec: StrategySpec, rules: Rules): Strategy {
  const payMinimumOnFirstDay: Strategy = (a, day) =>
    windowInfo(a, day, rules).first && a.credits >= rules.minDues ? { kind: "pay", amount: rules.minDues } : SKIP;

  switch (spec.kind) {
    case "minimumPayer":
      return payMinimumOnFirstDay;

    case "maxPayer":
      return (a, day) =>
        windowInfo(a, day, rules).first && a.credits >= rules.minDues
          ? { kind: "pay", amount: Math.min(a.credits, rules.maxDues ?? Infinity) }
          : SKIP;

    // The miss is decided once, on the first day of the window.
    case "forgetful": {
      const p = spec.p ?? 0.1;
      return (a, day, rng) => {
        if (!windowInfo(a, day, rules).first) return SKIP;
        if (rng.chance(p)) return SKIP;
        return payMinimumOnFirstDay(a, day, rng);
      };
    }

    case "lateRiser":
      return (a, day) =>
        windowInfo(a, day, rules).last && a.credits >= rules.minDues ? { kind: "pay", amount: rules.minDues } : SKIP;

    // A minimum payer never misses, so the quitter is forgetful(p) until its first reset.
    case "quitter": {
      const forgetful = makeStrategy({ kind: "forgetful", p: spec.p ?? 0.1 }, rules);
      return (a, day, rng) => (a.resets > 0 ? SKIP : forgetful(a, day, rng));
    }

    // Keeps enough credits for the next minimum payment.
    case "unlockHunter":
      return (a, day, rng) => {
        if (windowInfo(a, day, rules).first) return payMinimumOnFirstDay(a, day, rng);
        const tiersAbove = TIERS.length - 1 - tierIndex(a.tier);
        const affordable = Math.floor((a.credits - rules.minDues) / rules.unlockCostPerGap);
        const gaps = Math.min(tiersAbove, affordable);
        return gaps > 0 ? { kind: "unlock", gaps } : SKIP;
      };

    case "random":
      return (a, day, rng) => {
        if (!windowInfo(a, day, rules).open || a.credits < rules.minDues) return SKIP;
        if (rng.chance(0.5)) return SKIP;
        return { kind: "pay", amount: rng.int(rules.minDues, Math.min(a.credits, rules.maxDues ?? Infinity)) };
      };

    // Reacts to the rules: how much it pays depends on the multiplier and tier floors.
    case "climber":
      return (a, day) => {
        if (!windowInfo(a, day, rules).first || a.credits < rules.minDues) return SKIP;
        const need = amountToNextTier(a, rules);
        const cap = Math.min(a.credits, rules.maxDues ?? Infinity);
        const amount = need !== null && need <= cap ? Math.max(rules.minDues, need) : rules.minDues;
        return { kind: "pay", amount };
      };

    // A modeled player who responds to three of the Game's pressure tactics (see STRATEGY_INFO).
    // This is an assumption about behavior, not a measurement of real people.
    case "nudgeable": {
      const p = spec.p ?? 0.25;
      const t = spec.tactics ?? ALL_TACTICS;
      const resp = spec.response ?? DEFAULT_RESPONSE;
      return (a, day, rng) => {
        const w = windowInfo(a, day, rules);
        if (a.credits < rules.minDues || !w.open) return SKIP;
        if (w.first) {
          if (rng.chance(t.countdown ? p * resp.countdownFactor : p)) return SKIP;
          const need = t.almostThere ? amountToNextTier(a, rules) : null;
          const cap = Math.min(a.credits, rules.maxDues ?? Infinity);
          const nudged = need !== null && need <= cap && need <= rules.minDues * resp.nudgeLimit;
          return { kind: "pay", amount: nudged ? Math.max(rules.minDues, need) : rules.minDues };
        }
        if (w.last && t.streakWarning && a.streak > 0 && rng.chance(resp.warningSave)) {
          return { kind: "pay", amount: rules.minDues };
        }
        return SKIP;
      };
    }
  }
}
