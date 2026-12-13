import { describe, it, expect } from "vitest";
import { checkIn, newGame, nextDay, pay, type GameState } from "../lib/game/game";
import { compareRuns, runResult } from "../lib/game/calm";

function playMinimum(s: GameState): GameState {
  let g = s;
  while (!g.finished) {
    g = checkIn(g);
    const p = pay(g, 20);
    if (!p.error) g = p;
    g = nextDay(g);
  }
  return g;
}

describe("calm mode", () => {
  it("records no pressures but plays the same rivals", () => {
    const loud = newGame(7);
    const calm = newGame(7, "standard", { calm: true });
    expect(calm.calm).toBe(true);
    expect(loud.pressures.length).toBeGreaterThan(0);
    expect(calm.pressures).toEqual([]);
    expect(calm.rivals).toEqual(loud.rivals);
  });

  it("the same choices give the same outcome with or without tactics", () => {
    const a = runResult(playMinimum(newGame(3)));
    const b = runResult(playMinimum(newGame(3, "standard", { calm: true })));
    expect(b.calm).toBe(true);
    expect({ ...b, calm: false, pressures: 0 }).toEqual({ ...a, pressures: 0 });
    expect(a.pressures).toBeGreaterThan(0);
  });

  it("keeps the earlier run to compare against", () => {
    const first = runResult(playMinimum(newGame(3)));
    const g = newGame(3, "standard", { calm: true, compareTo: first });
    expect(g.compareTo).toEqual(first);
  });
});

describe("compareRuns", () => {
  it("puts the run with tactics first and computes the difference", () => {
    const loud = { calm: false, spentOnDues: 300, spentOnUnlocks: 60, score: 900, tier: "Sovereign" as const, rank: 2, resets: 0, pressures: 40 };
    const calm = { ...loud, calm: true, spentOnDues: 200, spentOnUnlocks: 0, score: 500, tier: "Elite" as const, rank: 6, pressures: 0 };
    const c = compareRuns(calm, loud);
    expect(c.withTactics).toBe(loud);
    expect(c.without).toBe(calm);
    expect(c.extraSpent).toBe(160);
  });
});
