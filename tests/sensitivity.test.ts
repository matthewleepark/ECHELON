import { describe, it, expect } from "vitest";
import { tacticSensitivity, SENSITIVITY_PARAMS, direction } from "../lib/sim/sensitivity";
import { tacticAblation } from "../lib/sim/ablation";
import { DEFAULT_RESPONSE, makeStrategy, NO_TACTICS } from "../lib/sim/strategies";
import { DEFAULT_RULES } from "../lib/economy/rules";
import { createRng } from "../lib/sim/rng";
import { newAccount, payDues } from "../lib/economy/dues";

const settings = { players: 90, days: 45, seeds: [1, 2] };

describe("response parameters", () => {
  it("defaults reproduce the old behavior", () => {
    expect(DEFAULT_RESPONSE).toEqual({ countdownFactor: 0.5, warningSave: 0.8, nudgeLimit: 3 });
    expect(tacticAblation(DEFAULT_RULES, settings, DEFAULT_RESPONSE)).toEqual(tacticAblation(DEFAULT_RULES, settings));
  });

  it("warningSave 0 means the warning never saves a streak", () => {
    const paid = { ...payDues(newAccount(0), 20, 1), resets: 0 };
    const s = makeStrategy(
      { kind: "nudgeable", p: 1, tactics: { ...NO_TACTICS, streakWarning: true }, response: { ...DEFAULT_RESPONSE, warningSave: 0 } },
      DEFAULT_RULES,
    );
    for (let seed = 0; seed < 30; seed++) expect(s(paid, 6, createRng(seed)).kind).toBe("skip");
  });
});

describe("direction", () => {
  it("treats changes under 0.5% as about zero", () => {
    expect(direction(0.004)).toBe(0);
    expect(direction(-0.02)).toBe(-1);
    expect(direction(0.018)).toBe(1);
  });
});

describe("tacticSensitivity", () => {
  const r = tacticSensitivity(DEFAULT_RULES, settings);

  it("has a baseline plus a low and high run for every assumption", () => {
    expect(r.baseline.id).toBe("baseline");
    expect(r.rows).toHaveLength(SENSITIVITY_PARAMS.length * 2);
    for (const row of r.rows) expect(Object.keys(row.effects).sort()).toEqual(["almostThere", "countdown", "none", "streakWarning"]);
  });

  it("marks which tactic effects change sign compared with the baseline", () => {
    for (const row of r.rows)
      for (const k of Object.keys(row.effects) as (keyof typeof row.effects)[])
        expect(row.flipped.includes(k)).toBe(direction(row.effects[k]) !== direction(r.baseline.effects[k]));
  });

  it("is deterministic", () => {
    expect(tacticSensitivity(DEFAULT_RULES, settings)).toEqual(r);
  });
});
