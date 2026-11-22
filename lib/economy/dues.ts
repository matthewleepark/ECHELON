import { DUES_CYCLE_DAYS, MIN_DUES, STARTING_CREDITS } from "./constants";
import { applyCredits } from "./credits";
import { statusScore, tierForScore, type Tier } from "./tiers";

// Days are integers counted from a fixed origin (the caller converts dates to day numbers).
// A cycle window for the open cycle is (cycleEndDay - DUES_CYCLE_DAYS, cycleEndDay].
export type Account = {
  credits: number;
  streak: number;
  totalDuesThisStreak: number;
  cycleEndDay: number;
  tier: Tier;
};

export class DuesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DuesError";
  }
}

export function newAccount(today: number): Account {
  return {
    credits: STARTING_CREDITS,
    streak: 0,
    totalDuesThisStreak: 0,
    cycleEndDay: today + DUES_CYCLE_DAYS,
    tier: "Commoner",
  };
}

function withTier(account: Account): Account {
  return {
    ...account,
    tier: tierForScore(statusScore(account.totalDuesThisStreak, account.streak)),
  };
}

export function payDues(account: Account, amount: number, today: number): Account {
  if (amount < MIN_DUES) {
    throw new DuesError(`Minimum dues is ${MIN_DUES} credits`);
  }
  const windowStart = account.cycleEndDay - DUES_CYCLE_DAYS;
  if (today <= windowStart || today > account.cycleEndDay) {
    throw new DuesError("Dues can only be paid during the open cycle");
  }
  const credits = applyCredits(account.credits, -amount);
  return withTier({
    ...account,
    credits,
    streak: account.streak + 1,
    totalDuesThisStreak: account.totalDuesThisStreak + amount,
    cycleEndDay: account.cycleEndDay + DUES_CYCLE_DAYS,
  });
}

// Call once per day (or whenever the account is loaded).
// If the open cycle has ended without a payment, reset the streak and advance the
// cycle so that it contains `today`.
export function resolveMissedCycle(account: Account, today: number): Account {
  if (today <= account.cycleEndDay) return account;
  const behind = today - account.cycleEndDay;
  const cyclesToAdvance = Math.ceil(behind / DUES_CYCLE_DAYS);
  return withTier({
    ...account,
    streak: 0,
    totalDuesThisStreak: 0,
    cycleEndDay: account.cycleEndDay + cyclesToAdvance * DUES_CYCLE_DAYS,
  });
}
