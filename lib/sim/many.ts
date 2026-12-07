// Run the same rules over several seeds: the first seed's full summary drives the charts,
// and the bands show how much Gini and top-10% share vary between seeds.

import type { Rules } from "../economy/rules";
import { gini, summarize, topShare, type SimSummary } from "./metrics";
import { populationFor, runSimulation, type PopulationKind } from "./runner";

export type ManySettings = { rules: Rules; players: number; days: number; seeds: number[]; population?: PopulationKind };

export type Band = {
  day: number;
  gini: number;
  giniMin: number;
  giniMax: number;
  top10: number;
  top10Min: number;
  top10Max: number;
};

export function runMany(s: ManySettings): { summary: SimSummary; band: Band[]; seeds: number[] } {
  const runs = s.seeds.map((seed) =>
    runSimulation({ rules: s.rules, population: populationFor(s.population ?? "fixed", s.players), days: s.days, seed }),
  );
  const band: Band[] = runs[0].days.map((_, i) => {
    const g = runs.map((r) => gini(r.days[i].scores));
    const t = runs.map((r) => topShare(r.days[i].scores, 0.1));
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    return {
      day: i + 1,
      gini: mean(g),
      giniMin: Math.min(...g),
      giniMax: Math.max(...g),
      top10: mean(t),
      top10Min: Math.min(...t),
      top10Max: Math.max(...t),
    };
  });
  return { summary: summarize(runs[0]), band, seeds: s.seeds };
}
