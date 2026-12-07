import type { Account } from "../economy/dues";
import type { Rules } from "../economy/rules";
import { TIERS, tierIndex } from "../economy/tiers";
import type { Action, Strategy, StrategySpec } from "./types";

const SKIP: Action = { kind: "skip" };

// Where `day` sits in the account's open dues cycle (cycleEndDay - cycleDays, cycleEndDay].
export function windowInfo(account: Account, day: number, rules: Rules) {
  const start = account.cycleEndDay - rules.duesCycleDays + 1;
  const open = day >= start && day <= account.cycleEndDay;
  return { open, first: open && day === start, last: open && day === account.cycleEndDay };
}

export function strategyLabel(spec: StrategySpec): string {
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
};

// Builds a strategy for one rule set. Each strategy only decides; the runner applies the action.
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
  }
}
