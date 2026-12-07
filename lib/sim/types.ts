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
  | "random"
  | "climber"
  | "nudgeable";

// Which of the Game's pressure tactics a "nudgeable" player is exposed to.
export type Tactics = { countdown: boolean; streakWarning: boolean; almostThere: boolean };

// `p` is the chance of missing a cycle (forgetful, quitter, nudgeable).
// How strongly a "nudgeable" player reacts. These numbers are modeling assumptions.
export type Response = {
  countdownFactor: number; // the countdown multiplies its chance of missing by this
  warningSave: number; // chance a last-day streak warning makes it pay
  nudgeLimit: number; // the almost-there nudge works if the next tier costs at most this many minimums
};

export type StrategySpec = { kind: StrategyKind; p?: number; tactics?: Tactics; response?: Response };
