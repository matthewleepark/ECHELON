import { describe, it, expect } from "vitest";
import { makeStrategy, amountToNextTier, ALL_TACTICS, NO_TACTICS } from "../lib/sim/strategies";
import { createRng } from "../lib/sim/rng";
import { runSimulation, responsiveMix, equalMix } from "../lib/sim/runner";
import { tacticAblation } from "../lib/sim/ablation";
import { toCsv } from "../lib/sim/csv";
import { DEFAULT_RULES, withRules } from "../lib/economy/rules";
import { newAccount, payDues } from "../lib/economy/dues";
import type { SimAccount } from "../lib/sim/types";

const SEED = 11;
const acct = (over: Partial<SimAccount> = {}): SimAccount => ({ ...newAccount(0), resets: 0, ...over });

describe("amountToNextTier", () => {
  it("is the smallest payment that reaches the next tier", () => {
    // empty account, streak 0 -> paying x gives x * 1.25; Gentry needs 50 -> 40
    expect(amountToNextTier(acct(), DEFAULT_RULES)).toBe(40);
    // with no multiplier it's just the floor
    expect(amountToNextTier(acct(), withRules({ streakMultiplier: 0 }))).toBe(50);
  });

  it("is null at Sovereign", () => {
    expect(amountToNextTier(acct({ tier: "Sovereign", totalDuesThisStreak: 1000, streak: 5 }), DEFAULT_RULES)).toBeNull();
  });
});

describe("climber", () => {
  const s = makeStrategy({ kind: "climber" }, DEFAULT_RULES);

  it("pays exactly enough to reach the next tier on the first day", () => {
    expect(s(acct(), 1, createRng(SEED))).toEqual({ kind: "pay", amount: 40 });
  });

  it("falls back to the minimum when the next tier is out of reach", () => {
    expect(s(acct({ credits: 30 }), 1, createRng(SEED))).toEqual({ kind: "pay", amount: 20 });
  });

  it("pays more when the multiplier is lower (it responds to the rules)", () => {
    const flat = makeStrategy({ kind: "climber" }, withRules({ streakMultiplier: 0 }));
    expect(flat(acct(), 1, createRng(SEED))).toEqual({ kind: "pay", amount: 50 });
  });
});

describe("nudgeable", () => {
  it("with every tactic off it behaves like forgetful(p) on the first day", () => {
    const n = makeStrategy({ kind: "nudgeable", p: 0.3, tactics: NO_TACTICS }, DEFAULT_RULES);
    const f = makeStrategy({ kind: "forgetful", p: 0.3 }, DEFAULT_RULES);
    for (let seed = 0; seed < 50; seed++) {
      expect(n(acct(), 1, createRng(seed))).toEqual(f(acct(), 1, createRng(seed)));
    }
  });

  it("the streak warning makes it pay on the last day when it has a streak", () => {
    const paid: SimAccount = { ...payDues(newAccount(0), 20, 1), resets: 0 }; // window 4-6
    const warned = makeStrategy({ kind: "nudgeable", p: 1, tactics: { ...NO_TACTICS, streakWarning: true } }, DEFAULT_RULES);
    const unwarned = makeStrategy({ kind: "nudgeable", p: 1, tactics: NO_TACTICS }, DEFAULT_RULES);
    let pays = 0;
    for (let seed = 0; seed < 100; seed++) if (warned(paid, 6, createRng(seed)).kind === "pay") pays++;
    expect(pays).toBeGreaterThan(60);
    expect(unwarned(paid, 6, createRng(1))).toEqual({ kind: "skip" });
  });

  it("the almost-there nudge makes it pay up to the next tier", () => {
    const n = makeStrategy({ kind: "nudgeable", p: 0, tactics: { ...NO_TACTICS, almostThere: true } }, DEFAULT_RULES);
    expect(n(acct(), 1, createRng(SEED))).toEqual({ kind: "pay", amount: 40 });
  });
});

describe("responsive population", () => {
  it("includes climber and nudgeable, and is deterministic", () => {
    const mix = responsiveMix(90);
    expect(mix.reduce((n, g) => n + g.count, 0)).toBe(90);
    const kinds = mix.map((g) => g.spec.kind);
    expect(kinds).toContain("climber");
    expect(kinds).toContain("nudgeable");
    const cfg = { rules: DEFAULT_RULES, population: mix, days: 30, seed: SEED };
    expect(runSimulation(cfg)).toEqual(runSimulation(cfg));
  });

  it("leaves the pre-registered equal mix unchanged", () => {
    expect(equalMix(14).map((g) => g.spec.kind)).not.toContain("climber");
  });

  it("dues respond to the multiplier with a responsive population", () => {
    const dues = (m: number) =>
      runSimulation({ rules: withRules({ streakMultiplier: m }), population: responsiveMix(90), days: 60, seed: SEED })
        .spentOnDues.reduce((a, b) => a + b, 0);
    expect(dues(0)).not.toBe(dues(1));
  });
});

describe("tacticAblation", () => {
  const settings = { players: 90, days: 60, seeds: [1, 2] };

  it("reports dues with all tactics, each one removed, and none", () => {
    const r = tacticAblation(DEFAULT_RULES, settings);
    expect(r.map((x) => x.id)).toEqual(["all", "no-countdown", "no-streakWarning", "no-almostThere", "none"]);
    const all = r[0];
    const none = r.at(-1)!;
    expect(all.duesPerPlayerDay).toBeGreaterThan(none.duesPerPlayerDay);
    expect(all.changeVsAll).toBe(0);
    // Removing the almost-there nudge costs dues. Removing the streak warning can raise dues:
    // more resets drop players to Commoner, where the nudge is cheap enough to fire (an interaction).
    expect(r.find((x) => x.id === "no-almostThere")!.changeVsAll).toBeLessThan(0);
    expect(r.find((x) => x.id === "no-streakWarning")!.resetsPerPlayer).toBeGreaterThan(all.resetsPerPlayer);
  });

  it("is deterministic", () => {
    expect(tacticAblation(DEFAULT_RULES, settings)).toEqual(tacticAblation(DEFAULT_RULES, settings));
  });
});

describe("toCsv", () => {
  it("quotes values that need it", () => {
    expect(toCsv(["a", "b"], [[1, 'x, "y"'], [2.5, "z"]])).toBe('a,b\n1,"x, ""y"""\n2.5,z\n');
  });
});
