import { DEFAULT_RULES, type Rules } from "./rules";

export class InsufficientCredits extends Error {
  constructor(message = "Not enough credits") {
    super(message);
    this.name = "InsufficientCredits";
  }
}

// Adds (positive) or spends (negative) credits. Balance can never go below 0.
export function applyCredits(balance: number, delta: number): number {
  const next = balance + delta;
  if (next < 0) throw new InsufficientCredits();
  return next;
}

// `lastCheckin` and `today` are "YYYY-MM-DD" in Pacific time.
// The caller is responsible for computing `today` in Pacific time.
export function canCheckIn(lastCheckin: string | null, today: string): boolean {
  return lastCheckin !== today;
}

export function checkIn(
  balance: number,
  lastCheckin: string | null,
  today: string,
  rules: Rules = DEFAULT_RULES,
): { balance: number; lastCheckin: string | null; awarded: boolean } {
  if (!canCheckIn(lastCheckin, today)) {
    return { balance, lastCheckin, awarded: false };
  }
  return {
    balance: applyCredits(balance, rules.checkinReward),
    lastCheckin: today,
    awarded: true,
  };
}
