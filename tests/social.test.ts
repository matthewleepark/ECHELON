import { describe, it, expect } from "vitest";
import { canSeeFullProfile, isUnlockValid, needsUnlockToConnect } from "../lib/social/gating";

describe("isUnlockValid", () => {
  const unlock = { viewer_tier: "Gentry", target_tier: "Elite" } as const;

  it("stays valid while both tiers are unchanged", () => {
    expect(isUnlockValid(unlock, "Gentry", "Elite")).toBe(true);
  });

  it("expires when the viewer's tier changes", () => {
    expect(isUnlockValid(unlock, "Aristocrat", "Elite")).toBe(false);
  });

  it("expires when the target's tier changes", () => {
    expect(isUnlockValid(unlock, "Gentry", "Sovereign")).toBe(false);
  });
});

describe("canSeeFullProfile", () => {
  it("is free for your own tier or lower, and for yourself", () => {
    expect(canSeeFullProfile({ viewerTier: "Elite", targetTier: "Gentry", isSelf: false, unlocks: [] })).toBe(true);
    expect(canSeeFullProfile({ viewerTier: "Elite", targetTier: "Elite", isSelf: false, unlocks: [] })).toBe(true);
    expect(canSeeFullProfile({ viewerTier: "Commoner", targetTier: "Sovereign", isSelf: true, unlocks: [] })).toBe(true);
  });

  it("needs a valid unlock for a higher tier", () => {
    const base = { viewerTier: "Gentry", targetTier: "Elite", isSelf: false } as const;
    expect(canSeeFullProfile({ ...base, unlocks: [] })).toBe(false);
    expect(canSeeFullProfile({ ...base, unlocks: [{ viewer_tier: "Gentry", target_tier: "Elite" }] })).toBe(true);
    expect(canSeeFullProfile({ ...base, unlocks: [{ viewer_tier: "Commoner", target_tier: "Elite" }] })).toBe(false);
  });
});

describe("needsUnlockToConnect", () => {
  it("only for higher tiers", () => {
    expect(needsUnlockToConnect("Gentry", "Elite")).toBe(true);
    expect(needsUnlockToConnect("Elite", "Gentry")).toBe(false);
    expect(needsUnlockToConnect("Elite", "Elite")).toBe(false);
  });
});
