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
  options: PatternId[]; // 4 choices, one of them the answer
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
  return shuffle(all, rng).map((q) => {
    const distractors = shuffle(
      PATTERN_IDS.filter((id) => id !== q.answer),
      rng,
    ).slice(0, 3);
    return { ...q, options: shuffle([q.answer, ...distractors], rng) };
  });
}
