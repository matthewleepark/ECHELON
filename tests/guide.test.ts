import { describe, it, expect } from "vitest";
import { validateGuideRequest, tierBucket, cacheKey } from "../lib/guide/request";
import { GUIDE_SYSTEM_PROMPT, guideUserMessage } from "../lib/guide/prompt";
import { fallbackText } from "../lib/guide/fallback";
import { RateLimiter, ResponseCache } from "../lib/guide/limits";
import { PATTERNS, PATTERN_IDS } from "../content/patterns";

const good = { patternId: "countdown", tier: "Gentry", streak: 2, day: 5 };

describe("validateGuideRequest", () => {
  it("accepts a well-formed request", () => {
    const r = validateGuideRequest(good);
    expect(r.ok).toBe(true);
    expect(validateGuideRequest({ ...good, creditsSpentOnStatus: 40 }).ok).toBe(true);
  });

  it.each([
    ["unknown patternId", { ...good, patternId: "be_rich" }],
    ["unknown tier", { ...good, tier: "King" }],
    ["negative streak", { ...good, streak: -1 }],
    ["fractional day", { ...good, day: 1.5 }],
    ["day out of range", { ...good, day: 31 }],
    ["missing field", { patternId: "countdown", tier: "Gentry", streak: 1 }],
    ["extra free-text field", { ...good, note: "my name is Sam" }],
    ["not an object", "countdown"],
    ["null", null],
  ])("rejects %s", (_name, body) => {
    expect(validateGuideRequest(body).ok).toBe(false);
  });
});

describe("tierBucket and cacheKey", () => {
  it("groups tiers into three buckets", () => {
    expect(tierBucket("Commoner")).toBe("starting");
    expect(tierBucket("Aristocrat")).toBe("middle");
    expect(tierBucket("Sovereign")).toBe("top");
  });

  it("caches by pattern and tier bucket only", () => {
    expect(cacheKey("countdown", "Gentry")).toBe(cacheKey("countdown", "Aristocrat"));
    expect(cacheKey("countdown", "Gentry")).not.toBe(cacheKey("rank_drop", "Gentry"));
  });
});

describe("guide prompt", () => {
  it("states the hard rules", () => {
    const p = GUIDE_SYSTEM_PROMPT.toLowerCase();
    expect(p).toContain("never urge");
    expect(p).toContain("only");
    expect(p).toContain("2");
  });

  it("includes the card's examples and nothing identifying", () => {
    for (const id of PATTERN_IDS) {
      const msg = guideUserMessage(PATTERNS[id], "middle");
      for (const ex of PATTERNS[id].examples) expect(msg).toContain(ex.app);
      expect(msg).toContain(PATTERNS[id].name);
    }
  });
});

describe("fallbackText", () => {
  it("uses the card's own words", () => {
    const t = fallbackText(PATTERNS.locked_profile);
    expect(t).toContain(PATTERNS.locked_profile.whyItWorks);
    expect(t).toContain(PATTERNS.locked_profile.examples[0].app);
  });
});

describe("RateLimiter", () => {
  it("allows up to the limit in the window, then blocks, then recovers", () => {
    const rl = new RateLimiter(3, 1000);
    expect([rl.take("a", 0), rl.take("a", 10), rl.take("a", 20), rl.take("a", 30)]).toEqual([true, true, true, false]);
    expect(rl.take("b", 30)).toBe(true);
    expect(rl.take("a", 1001)).toBe(true);
  });
});

describe("ResponseCache", () => {
  it("stores, returns, and evicts the oldest entry when full", () => {
    const c = new ResponseCache(2);
    c.set("x", "1");
    c.set("y", "2");
    c.set("z", "3");
    expect(c.get("x")).toBeUndefined();
    expect(c.get("z")).toBe("3");
  });
});
