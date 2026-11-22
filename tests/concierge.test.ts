import { describe, it, expect } from "vitest";
import { canSendConcierge, standingMessage } from "../lib/concierge/context";
import { fallbackLine, systemPrompt } from "../lib/concierge/prompts";
import { TIERS, nextTier } from "../lib/economy/tiers";

const facts = {
  tier: "Gentry" as const,
  streak: 2,
  credits: 140,
  statusScore: 75,
  daysUntilDuesDeadline: 1,
  checkedInToday: false,
};

describe("concierge rate limit", () => {
  it("allows 10 messages per day", () => {
    expect(canSendConcierge(0)).toBe(true);
    expect(canSendConcierge(9)).toBe(true);
    expect(canSendConcierge(10)).toBe(false);
  });
});

describe("standingMessage", () => {
  it("includes the standing facts and the next tier", () => {
    const msg = standingMessage(facts, "greeting");
    expect(msg).toContain("Tier: Gentry");
    expect(msg).toContain("Streak: 2 cycles");
    expect(msg).toContain("Next tier: Aristocrat, 75 status points away");
    expect(msg).toContain("Greet the member");
  });

  it("asks for a nudge when kind is nudge", () => {
    expect(standingMessage(facts, "nudge")).toContain("nudge");
  });
});

describe("systemPrompt", () => {
  it("always carries the personal-traits rule", () => {
    for (const tier of TIERS) {
      for (const condition of ["tiered", "neutral"] as const) {
        expect(systemPrompt(tier, condition)).toContain("Never comment on or guess at appearance");
      }
    }
  });

  it("neutral condition uses the same tone at every tier", () => {
    const neutral = TIERS.map((t) => systemPrompt(t, "neutral"));
    expect(new Set(neutral).size).toBe(1);
    expect(new Set(TIERS.map((t) => systemPrompt(t, "tiered"))).size).toBe(5);
  });

  it("has a fallback line for every tier", () => {
    for (const tier of TIERS) expect(fallbackLine(tier, "tiered").length).toBeGreaterThan(0);
  });
});

describe("nextTier", () => {
  it("returns the next tier and points needed, or null at the top", () => {
    expect(nextTier(0)).toEqual({ tier: "Gentry", pointsNeeded: 50 });
    expect(nextTier(149.5)).toEqual({ tier: "Aristocrat", pointsNeeded: 1 });
    expect(nextTier(900)).toBeNull();
  });
});
