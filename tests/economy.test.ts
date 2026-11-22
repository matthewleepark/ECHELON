import { describe, it, expect } from "vitest";
import {
  CHECKIN_REWARD,
  DUES_CYCLE_DAYS,
  MIN_DUES,
  STARTING_CREDITS,
  UNLOCK_COST_PER_GAP,
} from "../lib/economy/constants";
import { statusScore, tierForScore, tierIndex } from "../lib/economy/tiers";
import { unlockCost } from "../lib/economy/unlocks";
import { applyCredits, canCheckIn, checkIn, InsufficientCredits } from "../lib/economy/credits";
import {
  newAccount,
  payDues,
  resolveMissedCycle,
  DuesError,
  type Account,
} from "../lib/economy/dues";

describe("constants match CLAUDE.md game rules", () => {
  it("uses the documented values", () => {
    expect(STARTING_CREDITS).toBe(100);
    expect(CHECKIN_REWARD).toBe(10);
    expect(DUES_CYCLE_DAYS).toBe(3);
    expect(MIN_DUES).toBe(20);
    expect(UNLOCK_COST_PER_GAP).toBe(30);
  });
});

describe("statusScore", () => {
  it("is dues * (1 + 0.25 * streak)", () => {
    expect(statusScore(100, 0)).toBe(100);
    expect(statusScore(100, 4)).toBe(200);
    expect(statusScore(0, 10)).toBe(0);
  });
});

describe("tierForScore", () => {
  it.each([
    [0, "Commoner"],
    [49.9, "Commoner"],
    [50, "Gentry"],
    [149.9, "Gentry"],
    [150, "Aristocrat"],
    [349.9, "Aristocrat"],
    [350, "Elite"],
    [749.9, "Elite"],
    [750, "Sovereign"],
    [10000, "Sovereign"],
  ])("score %s -> %s", (score, tier) => {
    expect(tierForScore(score)).toBe(tier);
  });

  it("orders tiers from Commoner (0) to Sovereign (4)", () => {
    expect(tierIndex("Commoner")).toBe(0);
    expect(tierIndex("Sovereign")).toBe(4);
  });
});

describe("unlockCost", () => {
  it("is free to view your own tier or lower", () => {
    expect(unlockCost("Elite", "Elite")).toBe(0);
    expect(unlockCost("Elite", "Gentry")).toBe(0);
  });

  it("costs 30 credits per tier gap upward", () => {
    expect(unlockCost("Gentry", "Elite")).toBe(60); // 2 gaps
    expect(unlockCost("Commoner", "Sovereign")).toBe(120); // 4 gaps
  });
});

describe("credits", () => {
  it("adds and subtracts without going negative", () => {
    expect(applyCredits(100, 10)).toBe(110);
    expect(applyCredits(100, -100)).toBe(0);
  });

  it("throws instead of going negative", () => {
    expect(() => applyCredits(10, -11)).toThrow(InsufficientCredits);
  });

  it("allows one check-in per calendar day", () => {
    expect(canCheckIn(null, "2026-11-20")).toBe(true);
    expect(canCheckIn("2026-11-19", "2026-11-20")).toBe(true);
    expect(canCheckIn("2026-11-20", "2026-11-20")).toBe(false);
  });

  it("checkIn gives the reward once per day", () => {
    const first = checkIn(100, null, "2026-11-20");
    expect(first).toEqual({ balance: 110, lastCheckin: "2026-11-20", awarded: true });
    const again = checkIn(first.balance, first.lastCheckin, "2026-11-20");
    expect(again).toEqual({ balance: 110, lastCheckin: "2026-11-20", awarded: false });
  });
});

describe("dues and streaks", () => {
  const start: Account = newAccount(0);

  it("starts with 100 credits, streak 0, Commoner tier", () => {
    expect(start.credits).toBe(100);
    expect(start.streak).toBe(0);
    expect(start.totalDuesThisStreak).toBe(0);
    expect(start.tier).toBe("Commoner");
  });

  it("paying the minimum on time extends the streak and moves the cycle", () => {
    const paid = payDues(start, 20, 1);
    expect(paid.credits).toBe(80);
    expect(paid.streak).toBe(1);
    expect(paid.totalDuesThisStreak).toBe(20);
    expect(paid.cycleEndDay).toBe(DUES_CYCLE_DAYS + DUES_CYCLE_DAYS);
  });

  it("rejects dues below the minimum", () => {
    expect(() => payDues(start, 19, 1)).toThrow(DuesError);
  });

  it("rejects dues the user cannot afford", () => {
    const poor: Account = { ...start, credits: 15 };
    expect(() => payDues(poor, 20, 1)).toThrow(InsufficientCredits);
  });

  it("rejects paying ahead of the cycle window", () => {
    const paid = payDues(start, 20, 1); // window for next cycle is days 4-6
    expect(() => payDues(paid, 20, 3)).toThrow(DuesError);
  });

  it("paying in the next window extends the streak again", () => {
    const paid = payDues(start, 20, 1);
    const again = payDues(paid, 20, 4);
    expect(again.streak).toBe(2);
    expect(again.totalDuesThisStreak).toBe(40);
  });

  it("recalculates tier after a payment", () => {
    const rich: Account = { ...start, credits: 500 };
    const paid = payDues(rich, 200, 1); // score 200 * 1.25 = 250
    expect(paid.tier).toBe("Aristocrat");
  });

  it("missing the deadline resets the streak, total, and tier", () => {
    const rich: Account = { ...start, credits: 500 };
    const paid = payDues(rich, 200, 1); // cycle ends day 6 after this payment
    expect(paid.tier).toBe("Aristocrat");
    const missed = resolveMissedCycle(paid, 7);
    expect(missed.streak).toBe(0);
    expect(missed.totalDuesThisStreak).toBe(0);
    expect(missed.tier).toBe("Commoner");
    expect(missed.cycleEndDay).toBeGreaterThanOrEqual(7);
  });

  it("does nothing if the cycle is not over yet", () => {
    const paid = payDues(start, 20, 1);
    expect(resolveMissedCycle(paid, 4)).toEqual(paid);
  });
});
