// Writes the exploratory (NOT pre-registered) results shown on /findings.
//
//   npm run exploratory            500 players, 90 days, seeds 1-5 -> docs/results/exploratory.json
//   npm run exploratory -- --smoke tiny settings; prints only, writes nothing
//
// This is separate from scripts/run-prereg.ts on purpose and never touches the pre-registered run.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildExploratory } from "../lib/sim/exploratory";

const smoke = process.argv.includes("--smoke");
const settings = smoke
  ? { players: 90, days: 30, seeds: [1, 2] }
  : { players: 500, days: 90, seeds: [1, 2, 3, 4, 5] };

const t0 = Date.now();
const result = buildExploratory(settings);
const json = JSON.stringify(result, (_, v) => (typeof v === "number" ? Math.round(v * 10000) / 10000 : v), 2);
if (smoke) {
  console.log(json);
} else {
  const file = join(process.cwd(), "docs", "results", "exploratory.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, json + "\n");
  console.log(`Wrote ${file} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
