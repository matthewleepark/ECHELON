// Tactic ablation: how much dues the club collects with every modeled tactic on, with each
// one switched off, and with none. Uses the responsive population, whose "nudgeable"
// players react to three of the Game's tactics. This measures the model's assumptions,
// not real people (see STRATEGY_INFO.nudgeable).

import type { Rules } from "../economy/rules";
import { gini } from "./metrics";
import { responsiveMix, runSimulation } from "./runner";
import { ALL_TACTICS, NO_TACTICS } from "./strategies";
import type { Response, Tactics } from "./types";

export type AblationRow = {
  id: string;
  label: string;
  tactics: Tactics;
  duesPerPlayerDay: number;
  resetsPerPlayer: number;
  gini: number;
  changeVsAll: number; // relative change in dues vs. all tactics on (e.g. -0.08 = 8% less)
};

const VARIANTS: { id: string; label: string; tactics: Tactics }[] = [
  { id: "all", label: "All three tactics", tactics: ALL_TACTICS },
  { id: "no-countdown", label: "Without the countdown", tactics: { ...ALL_TACTICS, countdown: false } },
  { id: "no-streakWarning", label: "Without the streak warning", tactics: { ...ALL_TACTICS, streakWarning: false } },
  { id: "no-almostThere", label: "Without the almost-there nudge", tactics: { ...ALL_TACTICS, almostThere: false } },
  { id: "none", label: "No tactics", tactics: NO_TACTICS },
];

export function tacticAblation(
  rules: Rules,
  s: { players: number; days: number; seeds: number[] },
  response?: Response,
): AblationRow[] {
  const rows = VARIANTS.map((v) => {
    let dues = 0;
    let resets = 0;
    let g = 0;
    for (const seed of s.seeds) {
      const r = runSimulation({ rules, population: responsiveMix(s.players, v.tactics, response), days: s.days, seed });
      dues += r.spentOnDues.reduce((a, b) => a + b, 0) / (s.players * s.days);
      resets += r.resets.length / s.players;
      g += gini(r.days.at(-1)!.scores);
    }
    const n = s.seeds.length;
    return { ...v, duesPerPlayerDay: dues / n, resetsPerPlayer: resets / n, gini: g / n, changeVsAll: 0 };
  });
  const base = rows[0].duesPerPlayerDay;
  return rows.map((r) => ({ ...r, changeVsAll: base ? (r.duesPerPlayerDay - base) / base : 0 }));
}
