// Sensitivity of the tactic ablation to our modeling assumptions. Each reaction rate of the
// "nudgeable" player is moved to a low and a high value (one at a time), the ablation is rerun,
// and we report the effect of removing each tactic. If an effect changes sign, the conclusion
// depends on that assumption and must not be stated as robust.

import type { Rules } from "../economy/rules";
import { tacticAblation } from "./ablation";
import { DEFAULT_RESPONSE } from "./strategies";
import type { Response } from "./types";

type Effect = "countdown" | "streakWarning" | "almostThere" | "none";
export type Effects = Record<Effect, number>; // change in dues when the tactic is removed (none = all removed)

export type SensitivityRow = {
  id: string;
  param: keyof Response | "baseline";
  label: string;
  value: number | null;
  response: Response;
  effects: Effects;
  flipped: Effect[];
};

// Changes smaller than this (0.5% of dues) are treated as "about zero", so seed noise
// around zero doesn't count as a sign flip.
export const NEGLIGIBLE = 0.005;
export const direction = (v: number) => (Math.abs(v) < NEGLIGIBLE ? 0 : Math.sign(v));

export const SENSITIVITY_PARAMS: { key: keyof Response; label: string; low: number; high: number }[] = [
  { key: "countdownFactor", label: "Countdown multiplies the miss chance by", low: 0.25, high: 0.75 },
  { key: "warningSave", label: "Streak warning saves the streak with chance", low: 0.5, high: 0.95 },
  { key: "nudgeLimit", label: "Almost-there nudge works up to (× minimum)", low: 2, high: 5 },
];

function effectsFor(rules: Rules, s: { players: number; days: number; seeds: number[] }, response: Response): Effects {
  const rows = tacticAblation(rules, s, response);
  const get = (id: string) => rows.find((r) => r.id === id)!.changeVsAll;
  return { countdown: get("no-countdown"), streakWarning: get("no-streakWarning"), almostThere: get("no-almostThere"), none: get("none") };
}

export function tacticSensitivity(
  rules: Rules,
  s: { players: number; days: number; seeds: number[] },
): { baseline: SensitivityRow; rows: SensitivityRow[] } {
  const base = effectsFor(rules, s, DEFAULT_RESPONSE);
  const baseline: SensitivityRow = {
    id: "baseline",
    param: "baseline",
    label: "Our assumptions",
    value: null,
    response: DEFAULT_RESPONSE,
    effects: base,
    flipped: [],
  };
  const rows = SENSITIVITY_PARAMS.flatMap((p) =>
    (["low", "high"] as const).map((side) => {
      const response = { ...DEFAULT_RESPONSE, [p.key]: p[side] };
      const effects = effectsFor(rules, s, response);
      const flipped = (Object.keys(effects) as Effect[]).filter(
        (k) => direction(effects[k]) !== direction(base[k]),
      );
      return { id: `${p.key}-${side}`, param: p.key, label: p.label, value: p[side], response, effects, flipped };
    }),
  );
  return { baseline, rows };
}
