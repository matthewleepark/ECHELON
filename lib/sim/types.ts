// Shared interface between the Lab (lib/sim) and the Game (lib/game).
import type { Account } from "../economy/dues";

export type Rng = {
  next(): number; // uniform in [0, 1)
  int(min: number, max: number): number; // inclusive on both ends
  chance(p: number): boolean;
};

// An Account plus what the simulation tracks about it.
export type SimAccount = Account & { resets: number };

export type Action = { kind: "pay"; amount: number } | { kind: "skip" } | { kind: "unlock"; gaps: number };

// A strategy is a pure function: same account, day and rng state -> same action.
// It is built for one Rules set by makeStrategy (lib/sim/strategies.ts).
export type Strategy = (account: SimAccount, day: number, rng: Rng) => Action;

export type StrategyKind =
  | "minimumPayer"
  | "maxPayer"
  | "forgetful"
  | "lateRiser"
  | "quitter"
  | "unlockHunter"
  | "random";

// `p` is the chance of missing a cycle (forgetful, quitter).
export type StrategySpec = { kind: StrategyKind; p?: number };
