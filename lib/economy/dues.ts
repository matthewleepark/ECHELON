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
  freezesUsed?: number; // streak freezes used so far (Lab "fairer club" rules only)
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
  if (rules.maxDues !== null && amount > rules.maxDues) {
    throw new DuesError(`Maximum dues is ${rules.maxDues} credits`);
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
// If the open cycle has ended without a payment, advance the cycle so that it contains
// `today`, then: use streak freezes if enough are left to cover every missed cycle;
// otherwise reset the streak (wipe it, or halve it under resetMode "halve").
export function resolveMissedCycle(account: Account, today: number, rules: Rules = DEFAULT_RULES): Account {
  if (today <= account.cycleEndDay) return account;
  const behind = today - account.cycleEndDay;
  const cyclesMissed = Math.ceil(behind / rules.duesCycleDays);
  const cycleEndDay = account.cycleEndDay + cyclesMissed * rules.duesCycleDays;
  const used = account.freezesUsed ?? 0;
  if (account.streak > 0 && cyclesMissed <= rules.streakFreezes - used) {
    return { ...account, cycleEndDay, freezesUsed: used + cyclesMissed };
  }
  const halve = rules.resetMode === "halve" && cyclesMissed === 1;
  return withTier(
    {
      ...account,
      streak: halve ? Math.floor(account.streak / 2) : 0,
      totalDuesThisStreak: halve ? Math.floor(account.totalDuesThisStreak / 2) : 0,
      cycleEndDay,
    },
    rules,
  );
}
