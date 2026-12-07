import { describe, it, expect } from "vitest";
import * as constants from "../lib/economy/constants";
import { DEFAULT_RULES, withRules, type Rules } from "../lib/economy/rules";
import { statusScore, tierForScore, nextTier } from "../lib/economy/tiers";
import { unlockCost } from "../lib/economy/unlocks";
import { checkIn } from "../lib/economy/credits";
import { newAccount, payDues, resolveMissedCycle, DuesError } from "../lib/economy/dues";

describe("DEFAULT_RULES", () => {
  it("matches constants.ts (the rule set the Game uses)", () => {
    expect(DEFAULT_RULES).toEqual({
      startingCredits: constants.STARTING_CREDITS,
      checkinReward: constants.CHECKIN_REWARD,
      duesCycleDays: constants.DUES_CYCLE_DAYS,
      minDues: constants.MIN_DUES,
      unlockCostPerGap: constants.UNLOCK_COST_PER_GAP,
      streakMultiplier: constants.STREAK_MULTIPLIER_PER_STREAK,
      tierFloors: [0, 50, 150, 350, 750],
      resetMode: "wipe",
      streakFreezes: 0,
      maxDues: null,
    });
  });

  it("has no invite reward (removed in v2)", () => {
    expect("INVITE_REWARD" in constants).toBe(false);
  });
});

describe("withRules", () => {
  it("overrides only the fields given", () => {
    const r = withRules({ streakMultiplier: 0 });
    expect(r.streakMultiplier).toBe(0);
    expect(r.minDues).toBe(DEFAULT_RULES.minDues);
  });
});

describe("economy functions accept a Rules object", () => {
  const noMultiplier: Rules = withRules({ streakMultiplier: 0 });
  const cheap: Rules = withRules({ minDues: 5, duesCycleDays: 7, unlockCostPerGap: 10, checkinReward: 1, startingCredits: 40 });

  it("statusScore uses the multiplier from the rules", () => {
    expect(statusScore(100, 4)).toBe(200);
    expect(statusScore(100, 4, noMultiplier)).toBe(100);
    expect(statusScore(100, 4, withRules({ streakMultiplier: 0.5 }))).toBe(300);
  });

  it("tierForScore and nextTier use the tier floors from the rules", () => {
    const low = withRules({ tierFloors: [0, 10, 20, 30, 40] });
    expect(tierForScore(25, low)).toBe("Aristocrat");
    expect(nextTier(25, low)).toEqual({ tier: "Elite", pointsNeeded: 5 });
  });

  it("unlockCost uses the cost per gap from the rules", () => {
    expect(unlockCost("Commoner", "Elite", cheap)).toBe(30);
  });

  it("checkIn uses the reward from the rules", () => {
    expect(checkIn(0, null, "2026-12-01", cheap).balance).toBe(1);
  });

  it("dues use the cycle length, minimum, and starting credits from the rules", () => {
    const a = newAccount(0, cheap);
    expect(a.credits).toBe(40);
    expect(a.cycleEndDay).toBe(7);
    const paid = payDues(a, 5, 7, cheap);
    expect(paid.cycleEndDay).toBe(14);
    expect(resolveMissedCycle(paid, 15, cheap).cycleEndDay).toBe(21);
  });

  it("tier after paying is computed with the same rules", () => {
    const a = { ...newAccount(0, noMultiplier), credits: 1000 };
    const p1 = payDues(a, 100, 1, noMultiplier);
    const p2 = payDues(p1, 100, 4, noMultiplier);
    expect(p2.tier).toBe("Aristocrat"); // 200 with no multiplier (would be 300 with 0.25)
  });
});

describe("fairer-club rules", () => {
  const paidTwice = (rules = DEFAULT_RULES) => {
    const a = { ...newAccount(0, rules), credits: 1000 };
    return payDues(payDues(a, 100, 1, rules), 100, 4, rules); // streak 2, total 200, cycle ends day 9
  };

  it("default rules wipe the streak on a miss", () => {
    const missed = resolveMissedCycle(paidTwice(), 10);
    expect(missed.streak).toBe(0);
    expect(missed.totalDuesThisStreak).toBe(0);
  });

  it("resetMode halve keeps half the streak and half the dues", () => {
    const r = withRules({ resetMode: "halve" });
    const missed = resolveMissedCycle(paidTwice(r), 10, r);
    expect(missed.streak).toBe(1);
    expect(missed.totalDuesThisStreak).toBe(100);
    expect(missed.cycleEndDay).toBe(12);
  });

  it("a streak freeze covers one missed cycle, then the next miss resets", () => {
    const r = withRules({ streakFreezes: 1 });
    const frozen = resolveMissedCycle(paidTwice(r), 10, r);
    expect(frozen.streak).toBe(2);
    expect(frozen.totalDuesThisStreak).toBe(200);
    expect(frozen.freezesUsed).toBe(1);
    expect(frozen.cycleEndDay).toBe(12);
    const missedAgain = resolveMissedCycle(frozen, 13, r);
    expect(missedAgain.streak).toBe(0);
  });

  it("a freeze cannot cover more missed cycles than are left", () => {
    const r = withRules({ streakFreezes: 1 });
    expect(resolveMissedCycle(paidTwice(r), 13, r).streak).toBe(0); // two cycles missed at once
  });

  it("maxDues rejects payments above the cap", () => {
    const r = withRules({ maxDues: 50 });
    const a = { ...newAccount(0, r), credits: 500 };
    expect(() => payDues(a, 51, 1, r)).toThrow(DuesError);
    expect(payDues(a, 50, 1, r).totalDuesThisStreak).toBe(50);
  });
});
