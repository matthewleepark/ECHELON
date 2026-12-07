import { describe, it, expect } from "vitest";
import { compareFinal, diffParams } from "../lib/sim/compare";

const a = { gini: 0.44, top10: 0.3, tiers: [10, 20, 30, 20, 20], resets: 100, dues: 9000 };
const b = { gini: 0.3, top10: 0.25, tiers: [10, 20, 30, 25, 15], resets: 80, dues: 9900 };

describe("compareFinal", () => {
  it("lists each headline metric with A, B and the change", () => {
    const rows = compareFinal(a, b, { players: 100, days: 90 }, { players: 100, days: 90 });
    const gini = rows.find((r) => r.id === "gini")!;
    expect(gini.a).toBe(0.44);
    expect(gini.b).toBe(0.3);
    expect(gini.delta).toBeCloseTo(-0.14);
    expect(rows.find((r) => r.id === "sovereigns")!.delta).toBe(-5);
    // dues are per player per day, so runs of different sizes compare fairly
    expect(rows.find((r) => r.id === "dues")!.a).toBeCloseTo(1);
    expect(rows.find((r) => r.id === "dues")!.b).toBeCloseTo(1.1);
  });

  it("says whether lower is fairer for each metric", () => {
    const rows = compareFinal(a, b, { players: 100, days: 90 }, { players: 100, days: 90 });
    expect(rows.find((r) => r.id === "gini")!.better).toBe("lower");
    expect(rows.find((r) => r.id === "dues")!.better).toBe(null);
  });
});

describe("diffParams", () => {
  it("lists only the settings that changed", () => {
    expect(diffParams({ mult: 0.25, seed: 1, cap: 0 }, { mult: 0, seed: 1, cap: 60 })).toEqual([
      { key: "mult", a: 0.25, b: 0 },
      { key: "cap", a: 0, b: 60 },
    ]);
    expect(diffParams({ x: 1 }, { x: 1 })).toEqual([]);
  });
});
