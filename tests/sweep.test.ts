import { describe, it, expect } from "vitest";
import { DESIGN_GRID, evaluateDesign, paretoFront, runSweep, type DesignPoint } from "../lib/sim/sweep";
import { runMany } from "../lib/sim/many";
import { DEFAULT_RULES, withRules } from "../lib/economy/rules";

const small = { players: 70, days: 30, seeds: [1, 2] };

describe("evaluateDesign", () => {
  it("returns fairness and revenue numbers averaged over seeds", () => {
    const p = evaluateDesign({ id: "d", label: "default", rules: DEFAULT_RULES }, small);
    expect(p.gini.mean).toBeGreaterThan(0);
    expect(p.gini.min).toBeLessThanOrEqual(p.gini.mean);
    expect(p.gini.max).toBeGreaterThanOrEqual(p.gini.mean);
    expect(p.duesPerPlayerDay).toBeGreaterThan(0);
    expect(p.activeStreakShare).toBeGreaterThan(0);
    expect(p.activeStreakShare).toBeLessThanOrEqual(1);
  });

  it("is deterministic", () => {
    const d = { id: "d", label: "x", rules: withRules({ streakMultiplier: 0 }) };
    expect(evaluateDesign(d, small)).toEqual(evaluateDesign(d, small));
  });

  it("no multiplier is fairer than a big multiplier", () => {
    const flat = evaluateDesign({ id: "a", label: "a", rules: withRules({ streakMultiplier: 0 }) }, small);
    const steep = evaluateDesign({ id: "b", label: "b", rules: withRules({ streakMultiplier: 1 }) }, small);
    expect(flat.gini.mean).toBeLessThan(steep.gini.mean);
  });
});

describe("paretoFront", () => {
  const pt = (id: string, gini: number, dues: number) =>
    ({ id, gini: { mean: gini }, duesPerPlayerDay: dues }) as unknown as DesignPoint;

  it("keeps designs no other design beats on both fairness and revenue", () => {
    const pts = [pt("a", 0.2, 5), pt("b", 0.3, 8), pt("c", 0.35, 6), pt("d", 0.5, 9), pt("e", 0.25, 4)];
    expect(paretoFront(pts).sort()).toEqual(["a", "b", "d"]);
  });

  it("handles ties without dropping both", () => {
    expect(paretoFront([pt("a", 0.2, 5), pt("b", 0.2, 5)])).toHaveLength(1);
  });
});

describe("runSweep", () => {
  it("evaluates every design and reports progress", () => {
    const seen: number[] = [];
    const designs = DESIGN_GRID.slice(0, 3);
    const r = runSweep(designs, small, (done) => seen.push(done));
    expect(r.points).toHaveLength(3);
    expect(seen).toEqual([1, 2, 3]);
    expect(r.front.length).toBeGreaterThan(0);
  });

  it("the grid has unique ids and includes the game's default rules", () => {
    expect(new Set(DESIGN_GRID.map((d) => d.id)).size).toBe(DESIGN_GRID.length);
    expect(DESIGN_GRID.some((d) => JSON.stringify(d.rules) === JSON.stringify(DEFAULT_RULES))).toBe(true);
  });
});

describe("runMany", () => {
  it("returns the first seed's summary plus min/mean/max bands across seeds", () => {
    const r = runMany({ rules: DEFAULT_RULES, players: 70, days: 30, seeds: [1, 2, 3] });
    expect(r.band).toHaveLength(30);
    for (const b of r.band) {
      expect(b.giniMin).toBeLessThanOrEqual(b.gini);
      expect(b.giniMax).toBeGreaterThanOrEqual(b.gini);
    }
    expect(r.summary.gini).toHaveLength(30);
    expect(runMany({ rules: DEFAULT_RULES, players: 70, days: 30, seeds: [1, 2, 3] })).toEqual(r);
  });
});
