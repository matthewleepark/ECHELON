// Design-space sweep: run many rule sets and compare fairness (Gini) with how much the
// club collects in dues (what an app designer is paid for). Pure and deterministic.

import { DEFAULT_RULES, withRules, type Rules } from "../economy/rules";
import { gini, topShare } from "./metrics";
import { populationFor, runSimulation, type PopulationKind } from "./runner";

export type Design = { id: string; label: string; rules: Rules };
export type SweepSettings = { players: number; days: number; seeds: number[]; population?: PopulationKind };
type Spread = { mean: number; min: number; max: number };

export type DesignPoint = {
  id: string;
  label: string;
  rules: Rules;
  gini: Spread;
  top10: number;
  duesPerPlayerDay: number; // credits paid in dues per player per day (the app's "revenue")
  activeStreakShare: number; // share of players with a live streak at the end ("engagement")
};

function spread(xs: number[]): Spread {
  return { mean: xs.reduce((a, b) => a + b, 0) / xs.length, min: Math.min(...xs), max: Math.max(...xs) };
}

const MULTIPLIERS = [0, 0.1, 0.25, 0.5, 0.75, 1];
const RESET_VARIANTS: { key: string; label: string; rules: Partial<Rules> }[] = [
  { key: "wipe", label: "wipe", rules: {} },
  { key: "halve", label: "halve", rules: { resetMode: "halve" } },
  { key: "freeze", label: "wipe + 1 freeze", rules: { streakFreezes: 1 } },
  { key: "gentle", label: "halve + 1 freeze + cap 60", rules: { resetMode: "halve", streakFreezes: 1, maxDues: 60 } },
];

// 6 multipliers x 4 reset rules = 24 designs. The game's default is "m0.25-wipe".
export const DESIGN_GRID: Design[] = MULTIPLIERS.flatMap((m) =>
  RESET_VARIANTS.map((v) => ({
    id: `m${m}-${v.key}`,
    label: `multiplier ${m}, ${v.label}`,
    rules: m === DEFAULT_RULES.streakMultiplier && v.key === "wipe" ? DEFAULT_RULES : withRules({ streakMultiplier: m, ...v.rules }),
  })),
);

export function evaluateDesign(design: Design, s: SweepSettings): DesignPoint {
  const ginis: number[] = [];
  const tops: number[] = [];
  const dues: number[] = [];
  const active: number[] = [];
  for (const seed of s.seeds) {
    const r = runSimulation({ rules: design.rules, population: populationFor(s.population ?? "fixed", s.players), days: s.days, seed });
    const last = r.days.at(-1)!;
    ginis.push(gini(last.scores));
    tops.push(topShare(last.scores, 0.1));
    dues.push(r.spentOnDues.reduce((a, b) => a + b, 0) / (s.players * s.days));
    active.push(last.streaks.filter((x) => x > 0).length / s.players);
  }
  return {
    id: design.id,
    label: design.label,
    rules: design.rules,
    gini: spread(ginis),
    top10: spread(tops).mean,
    duesPerPlayerDay: spread(dues).mean,
    activeStreakShare: spread(active).mean,
  };
}

// Designs where nothing else is both fairer (lower Gini) and earns at least as much,
// with at least one strictly better. On exact ties only the first is kept.
export function paretoFront(points: DesignPoint[]): string[] {
  const front: string[] = [];
  points.forEach((p, i) => {
    const beaten = points.some(
      (q, j) =>
        j !== i &&
        q.gini.mean <= p.gini.mean &&
        q.duesPerPlayerDay >= p.duesPerPlayerDay &&
        (q.gini.mean < p.gini.mean || q.duesPerPlayerDay > p.duesPerPlayerDay || j < i),
    );
    if (!beaten) front.push(p.id);
  });
  return front;
}

export function runSweep(
  designs: Design[],
  s: SweepSettings,
  onProgress?: (done: number, total: number) => void,
): { points: DesignPoint[]; front: string[] } {
  const points: DesignPoint[] = [];
  for (const d of designs) {
    points.push(evaluateDesign(d, s));
    onProgress?.(points.length, designs.length);
  }
  return { points, front: paretoFront(points) };
}
