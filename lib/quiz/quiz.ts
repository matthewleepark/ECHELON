// "Spot the tactic" quiz: real-world examples from content/patterns.ts (sourced in
// docs/CATALOG.md), and the player picks which pattern each one is.

import { PATTERN_IDS, PATTERNS, type PatternId } from "@/content/patterns";
import { createRng } from "../sim/rng";
import type { Rng } from "../sim/types";

export type QuizQuestion = {
  app: string;
  example: string;
  source: string;
  answer: PatternId;
  options: PatternId[]; // all seven tactics, in the same order on every card
};

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildQuiz(seed: number): QuizQuestion[] {
  const rng = createRng(seed);
  const all = PATTERN_IDS.flatMap((id) => PATTERNS[id].examples.map((ex) => ({ ...ex, answer: id })));
  // Every card offers all seven tactics in one fixed order, so players can't narrow
  // it down by elimination and can find each option in the same place every time.
  return shuffle(all, rng).map((q) => ({ ...q, options: [...PATTERN_IDS] }));
}
