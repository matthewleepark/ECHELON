import { describe, it, expect } from "vitest";
import * as constants from "../lib/economy/constants";
import { DEFAULT_RULES, withRules, type Rules } from "../lib/economy/rules";
import { statusScore, tierForScore, nextTier } from "../lib/economy/tiers";
import { unlockCost } from "../lib/economy/unlocks";
import { checkIn } from "../lib/economy/credits";
import { newAccount, payDues, resolveMissedCycle } from "../lib/economy/dues";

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
