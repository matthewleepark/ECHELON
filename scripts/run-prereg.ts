// Runs the pre-registered Lab experiments from docs/PREREG.md and writes the results as JSON.
//
//   npm run prereg            the real run (1,000 players, 90 days, seeds 1-20) -> docs/results/prereg.json
//   npm run prereg -- --smoke tiny settings to check the script works; prints only, writes nothing
//
// Do not run the real experiment until every prediction in docs/PREREG.md is filled in.
// Do not change these settings after the first real run (CLAUDE.md).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { withRules, DEFAULT_RULES, type Rules } from "../lib/economy/rules";
import { equalMix, runSimulation } from "../lib/sim/runner";
import { summarize, type SimSummary } from "../lib/sim/metrics";

const smoke = process.argv.includes("--smoke");

const SETTINGS = smoke
  ? { players: 70, days: 30, seeds: [1, 2] }
  : { players: 1000, days: 90, seeds: Array.from({ length: 20 }, (_, i) => i + 1) };
const MULTIPLIERS = [0, 0.1, 0.25, 0.5];

type Spread = { mean: number; min: number; max: number };

function spread(values: number[]): Spread {
  const xs = values.filter((v) => Number.isFinite(v));
  if (xs.length === 0) return { mean: NaN, min: NaN, max: NaN };
  return { mean: xs.reduce((a, b) => a + b, 0) / xs.length, min: Math.min(...xs), max: Math.max(...xs) };
}

function runAll(rules: Rules): SimSummary[] {
  return SETTINGS.seeds.map((seed) =>
    summarize(runSimulation({ rules, population: equalMix(SETTINGS.players), days: SETTINGS.days, seed })),
  );
}

function round(x: unknown): unknown {
  if (typeof x === "number") return Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null;
  if (Array.isArray(x)) return x.map(round);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round(v)]));
  return x;
}

const base = runAll(DEFAULT_RULES);
const strategies = base[0].strategies;

const results = {
  generatedAt: new Date().toISOString(),
  settings: { ...SETTINGS, mix: "equalMix (7 strategies; forgetful split 0.1 / 0.25)", rules: DEFAULT_RULES },

  q1_concentration: {
    giniDay90: spread(base.map((s) => s.final.gini)),
    top10ShareDay90: spread(base.map((s) => s.final.top10)),
    sovereignCountDay90: spread(base.map((s) => s.final.tiers[4])), // for context
  },

  q2_streaks: Object.fromEntries(
    ["forgetful(0.1)", "forgetful(0.25)"].map((name) => [
      name,
      {
        medianLostStreakCycles: spread(base.map((s) => s.medianLostStreak[name] ?? NaN)),
        survivalAtDay30: spread(base.map((s) => s.survival[name][Math.min(29, SETTINGS.days - 1)])),
        survivalAtEnd: spread(base.map((s) => s.survival[name].at(-1)!)),
      },
    ]),
  ),

  q3_multiplier: Object.fromEntries(
    MULTIPLIERS.map((m) => {
      const runs = m === DEFAULT_RULES.streakMultiplier ? base : runAll(withRules({ streakMultiplier: m }));
      return [
        String(m),
        { gini: spread(runs.map((s) => s.final.gini)), top10Share: spread(runs.map((s) => s.final.top10)) },
      ];
    }),
  ),

  q4_pay_more_vs_reliably: Object.fromEntries(
    ["maxPayer", "minimumPayer"].map((name) => [
      name,
      {
        medianDayReachedSovereign: spread(base.map((s) => s.sovereign[name].median ?? NaN)),
        shareReachedSovereign: spread(base.map((s) => s.sovereign[name].reached / s.sovereign[name].total)),
        timesLostSovereign: spread(base.map((s) => s.sovereign[name].lostSovereign)),
      },
    ]),
  ),

  q5_cost_of_a_reset: base[0].lostByTier.map(({ tier }, t) => ({
    tier,
    resets: spread(base.map((s) => s.lostByTier[t].resets)),
    averageScoreLost: spread(base.map((s) => (s.lostByTier[t].resets ? s.lostByTier[t].averageLost : NaN))),
  })),

  strategies,
};

const json = JSON.stringify(round(results), null, 2);
if (smoke) {
  console.log(json);
  console.log("\nSmoke run only (tiny settings). Nothing was written.");
} else {
  const out = join(__dirname, "..", "docs", "results", "prereg.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, json + "\n");
  console.log(`Wrote ${out}`);
}
