import { describe, it, expect } from "vitest";
import { buildExploratory } from "../lib/sim/exploratory";

describe("buildExploratory", () => {
  const r = buildExploratory({ players: 70, days: 30, seeds: [1] }, new Date("2026-12-13T00:00:00Z"));

  it("summarizes the sweep with the Game rules and the fairest designs", () => {
    expect(r.sweep.designs).toBe(24);
    expect(r.sweep.gameRules.label).toBe("multiplier 0.25, wipe");
    expect(r.sweep.fairest.gini).toBeLessThanOrEqual(r.sweep.gameRules.gini);
    expect(r.sweep.front.length).toBeGreaterThan(0);
  });

  it("has the tactic test and a verdict for each tactic", () => {
    expect(r.tactics.map((t) => t.id)).toEqual(["all", "no-countdown", "no-streakWarning", "no-almostThere", "none"]);
    expect(r.verdicts.map((v) => v.id)).toEqual(["countdown", "streakWarning", "almostThere", "none"]);
    for (const v of r.verdicts) expect(v.robust).toBe(v.changesWhen.length === 0);
  });

  it("is deterministic apart from the timestamp", () => {
    expect(buildExploratory({ players: 70, days: 30, seeds: [1] }, new Date("2026-12-13T00:00:00Z"))).toEqual(r);
  });
});
