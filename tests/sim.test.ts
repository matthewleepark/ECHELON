import { describe, it, expect } from "vitest";
import { createRng, deriveSeed } from "../lib/sim/rng";
import { makeStrategy, windowInfo } from "../lib/sim/strategies";
import { runSimulation, equalMix } from "../lib/sim/runner";
import {
  gini,
  topShare,
  tierCounts,
  survivalCurve,
  daysToSovereign,
  scoreLostByTier,
  summarize,
} from "../lib/sim/metrics";
import { DEFAULT_RULES, withRules } from "../lib/economy/rules";
import { newAccount, payDues } from "../lib/economy/dues";
import type { SimAccount } from "../lib/sim/types";

const SEED = 42;

function sim(account = newAccount(0)): SimAccount {
  return { ...account, resets: 0 };
}

describe("rng", () => {
  it("is deterministic for a seed", () => {
    const a = createRng(SEED);
    const b = createRng(SEED);
    const xs = Array.from({ length: 5 }, () => a.next());
    const ys = Array.from({ length: 5 }, () => b.next());
    expect(xs).toEqual(ys);
  });

  it("differs between seeds and stays in [0, 1)", () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
    const r = createRng(SEED);
    for (let i = 0; i < 1000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it("int is inclusive and chance respects 0 and 1", () => {
    const r = createRng(SEED);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(3, 5));
    expect([...seen].sort()).toEqual([3, 4, 5]);
    expect(r.chance(0)).toBe(false);
    expect(r.chance(1)).toBe(true);
  });

  it("deriveSeed gives each member its own stream", () => {
    expect(deriveSeed(SEED, 0)).not.toBe(deriveSeed(SEED, 1));
    expect(deriveSeed(SEED, 3)).toBe(deriveSeed(SEED, 3));
  });
});

describe("windowInfo", () => {
  it("knows the first and last day of the open cycle", () => {
    const a = newAccount(0); // window days 1-3
    expect(windowInfo(a, 1, DEFAULT_RULES)).toEqual({ open: true, first: true, last: false });
    expect(windowInfo(a, 3, DEFAULT_RULES)).toEqual({ open: true, first: false, last: true });
    const paid = payDues(a, 20, 1); // next window days 4-6
    expect(windowInfo(paid, 2, DEFAULT_RULES).open).toBe(false);
  });
});

describe("strategies", () => {
  const rules = DEFAULT_RULES;
  const rng = () => createRng(SEED);

  it("minimumPayer pays exactly the minimum on the first day of the window", () => {
    const s = makeStrategy({ kind: "minimumPayer" }, rules);
    expect(s(sim(), 1, rng())).toEqual({ kind: "pay", amount: 20 });
    expect(s(sim(), 2, rng())).toEqual({ kind: "skip" });
  });

  it("maxPayer pays everything it has", () => {
    const s = makeStrategy({ kind: "maxPayer" }, rules);
    expect(s(sim(), 1, rng())).toEqual({ kind: "pay", amount: 100 });
    expect(s({ ...sim(), credits: 10 }, 1, rng())).toEqual({ kind: "skip" });
  });

  it("forgetful(0) always pays and forgetful(1) never does", () => {
    expect(makeStrategy({ kind: "forgetful", p: 0 }, rules)(sim(), 1, rng())).toEqual({ kind: "pay", amount: 20 });
    expect(makeStrategy({ kind: "forgetful", p: 1 }, rules)(sim(), 1, rng())).toEqual({ kind: "skip" });
  });

  it("lateRiser pays on the last day only", () => {
    const s = makeStrategy({ kind: "lateRiser" }, rules);
    expect(s(sim(), 1, rng())).toEqual({ kind: "skip" });
    expect(s(sim(), 3, rng())).toEqual({ kind: "pay", amount: 20 });
  });

  it("quitter stops paying after its first reset", () => {
    const s = makeStrategy({ kind: "quitter", p: 0 }, rules);
    expect(s(sim(), 1, rng())).toEqual({ kind: "pay", amount: 20 });
    expect(s({ ...sim(), resets: 1 }, 1, rng())).toEqual({ kind: "skip" });
  });

  it("unlockHunter pays the minimum, then spends the rest on unlocks but keeps the next dues", () => {
    const s = makeStrategy({ kind: "unlockHunter" }, rules);
    expect(s(sim(), 1, rng())).toEqual({ kind: "pay", amount: 20 });
    const paid = { ...sim(payDues(newAccount(0), 20, 1)) }; // 80 credits, Commoner
    expect(s(paid, 2, rng())).toEqual({ kind: "unlock", gaps: 2 }); // (80 - 20) / 30 = 2
    expect(s({ ...paid, credits: 40 }, 2, rng())).toEqual({ kind: "skip" });
  });

  it("random only pays affordable amounts at or above the minimum", () => {
    const s = makeStrategy({ kind: "random" }, rules);
    const r = rng();
    for (let i = 0; i < 200; i++) {
      const a = s(sim(), 1, r);
      if (a.kind === "pay") {
        expect(a.amount).toBeGreaterThanOrEqual(20);
        expect(a.amount).toBeLessThanOrEqual(100);
      } else {
        expect(a.kind).toBe("skip");
      }
    }
  });
});

describe("runSimulation", () => {
  const config = { rules: DEFAULT_RULES, population: equalMix(70), days: 30, seed: SEED };

  it("is deterministic: same seed, same result", () => {
    expect(runSimulation(config)).toEqual(runSimulation(config));
  });

  it("changes with the seed", () => {
    const a = runSimulation(config);
    const b = runSimulation({ ...config, seed: SEED + 1 });
    expect(a.days.at(-1)!.scores).not.toEqual(b.days.at(-1)!.scores);
  });

  it("returns one snapshot per day with one entry per member", () => {
    const r = runSimulation(config);
    expect(r.days).toHaveLength(30);
    expect(r.members).toHaveLength(70);
    expect(r.days[0].scores).toHaveLength(70);
  });

  it("a minimum payer never resets and keeps a streak of one per cycle", () => {
    const r = runSimulation({ ...config, population: [{ spec: { kind: "minimumPayer" }, count: 3 }] });
    expect(r.resets).toHaveLength(0);
    expect(r.days.at(-1)!.streaks).toEqual([10, 10, 10]); // 30 days / 3-day cycles
  });

  it("a forgetful(1) player never builds a streak", () => {
    const r = runSimulation({ ...config, population: [{ spec: { kind: "forgetful", p: 1 }, count: 2 }] });
    expect(r.days.at(-1)!.streaks).toEqual([0, 0]);
  });

  it("credits never go negative", () => {
    const r = runSimulation(config);
    for (const d of r.days) for (const c of d.credits) expect(c).toBeGreaterThanOrEqual(0);
  });

  it("with no multiplier, a minimum payer's score is just dues paid", () => {
    const r = runSimulation({
      ...config,
      rules: withRules({ streakMultiplier: 0 }),
      population: [{ spec: { kind: "minimumPayer" }, count: 1 }],
    });
    expect(r.days.at(-1)!.scores[0]).toBe(200);
  });
});

describe("metrics", () => {
  it("gini is 0 for equal values and near 1 when one holds everything", () => {
    expect(gini([5, 5, 5, 5])).toBe(0);
    expect(gini([0, 0, 0, 10])).toBeCloseTo(0.75);
    expect(gini([1, 2, 3, 4])).toBeCloseTo(0.25);
    expect(gini([0, 0, 0])).toBe(0);
    expect(gini([])).toBe(0);
  });

  it("topShare returns the share held by the top fraction", () => {
    const values = [1, 1, 1, 1, 1, 1, 1, 1, 1, 91];
    expect(topShare(values, 0.1)).toBeCloseTo(0.91);
    expect(topShare([0, 0], 0.1)).toBe(0);
  });

  it("tierCounts counts members per tier", () => {
    expect(tierCounts([0, 0, 4, 1])).toEqual([2, 1, 0, 0, 1]);
  });

  it("survivalCurve is 1 until the first reset, then drops", () => {
    const r = runSimulation({
      rules: DEFAULT_RULES,
      population: [{ spec: { kind: "forgetful", p: 0.5 }, count: 50 }],
      days: 30,
      seed: SEED,
    });
    const curve = survivalCurve(r, "forgetful(0.5)");
    expect(curve[0]).toBe(1);
    expect(curve.at(-1)!).toBeLessThan(0.2);
    for (let i = 1; i < curve.length; i++) expect(curve[i]).toBeLessThanOrEqual(curve[i - 1]);
  });

  it("daysToSovereign and scoreLostByTier summarize a run", () => {
    const r = runSimulation({ rules: DEFAULT_RULES, population: equalMix(70), days: 90, seed: SEED });
    const dts = daysToSovereign(r);
    // maxPayer: 110, then 30 per cycle -> Sovereign on day 19. minimumPayer: 20 per cycle -> day 31.
    expect(dts.maxPayer.median).toBe(19);
    expect(dts.minimumPayer.median).toBe(31);
    expect(dts.minimumPayer.reached).toBe(dts.minimumPayer.total);
    const lost = scoreLostByTier(r);
    expect(lost.length).toBe(5);
    const s = summarize(r);
    expect(s.gini).toHaveLength(90);
    expect(s.final.gini).toBeGreaterThan(0);
  });
});

describe("fairer-club rules in the sim", () => {
  const base = { population: [{ spec: { kind: "forgetful" as const, p: 0.25 }, count: 50 }], days: 90, seed: SEED };

  it("streak freezes mean fewer resets for forgetful players", () => {
    const strict = runSimulation({ ...base, rules: DEFAULT_RULES });
    const kind = runSimulation({ ...base, rules: withRules({ streakFreezes: 2 }) });
    expect(kind.resets.length).toBeLessThan(strict.resets.length);
  });

  it("halving costs less per reset than wiping", () => {
    const wipe = runSimulation({ ...base, rules: DEFAULT_RULES });
    const halve = runSimulation({ ...base, rules: withRules({ resetMode: "halve" }) });
    const avg = (r: typeof wipe) => r.resets.reduce((s, x) => s + x.scoreLost, 0) / r.resets.length;
    expect(avg(halve)).toBeLessThan(avg(wipe));
  });

  it("a dues cap stops maxPayer paying more than the cap", () => {
    const r = runSimulation({
      population: [{ spec: { kind: "maxPayer" }, count: 1 }],
      days: 3,
      seed: SEED,
      rules: withRules({ maxDues: 40 }),
    });
    expect(r.spentOnDues[0]).toBe(40);
    expect(r.invalidActions).toBe(0);
  });
});
