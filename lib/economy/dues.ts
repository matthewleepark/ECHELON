import { DEFAULT_RULES, type Rules } from "./rules";
import { applyCredits } from "./credits";
import { statusScore, tierForScore, type Tier } from "./tiers";

// Days are integers counted from a fixed origin (the caller converts dates to day numbers).
// A cycle window for the open cycle is (cycleEndDay - duesCycleDays, cycleEndDay].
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

export function newAccount(today: number, rules: Rules = DEFAULT_RULES): Account {
  return {
    credits: rules.startingCredits,
    streak: 0,
    totalDuesThisStreak: 0,
    cycleEndDay: today + rules.duesCycleDays,
    tier: "Commoner",
  };
}

function withTier(account: Account, rules: Rules): Account {
  return {
    ...account,
    tier: tierForScore(statusScore(account.totalDuesThisStreak, account.streak, rules), rules),
  };
}

export function payDues(account: Account, amount: number, today: number, rules: Rules = DEFAULT_RULES): Account {
  if (amount < rules.minDues) {
    throw new DuesError(`Minimum dues is ${rules.minDues} credits`);
  }
  const windowStart = account.cycleEndDay - rules.duesCycleDays;
  if (today <= windowStart || today > account.cycleEndDay) {
    throw new DuesError("Dues can only be paid during the open cycle");
  }
  const credits = applyCredits(account.credits, -amount);
  return withTier({
    ...account,
    credits,
    streak: account.streak + 1,
    totalDuesThisStreak: account.totalDuesThisStreak + amount,
    cycleEndDay: account.cycleEndDay + rules.duesCycleDays,
  }, rules);
}

// Call once per day (or whenever the account is loaded).
// If the open cycle has ended without a payment, reset the streak and advance the
// cycle so that it contains `today`.
export function resolveMissedCycle(account: Account, today: number, rules: Rules = DEFAULT_RULES): Account {
  if (today <= account.cycleEndDay) return account;
  const behind = today - account.cycleEndDay;
  const cyclesToAdvance = Math.ceil(behind / rules.duesCycleDays);
  return withTier({
    ...account,
    streak: 0,
    totalDuesThisStreak: 0,
    cycleEndDay: account.cycleEndDay + cyclesToAdvance * rules.duesCycleDays,
  }, rules);
}
