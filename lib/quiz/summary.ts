// End-of-quiz breakdown: which tactics the player spotted and which ones fooled them.
// Pure function over the answers given this session. Nothing is saved or sent.

import { PATTERN_IDS, type PatternId } from "@/content/patterns";

export type QuizAnswer = { answer: PatternId; picked: PatternId };

export type TacticResult = {
  id: PatternId;
  asked: number;
  correct: number;
  missed: number;
  // What the player picked instead when they got this tactic wrong, most common first.
  mistakenFor: { id: PatternId; count: number }[];
};

export type QuizSummary = {
  score: number;
  total: number;
  byTactic: TacticResult[]; // tactics that came up, in the standard order
  fooledBy: TacticResult[]; // tactics missed at least once, most missed first
  spotted: TacticResult[]; // tactics answered right every time
};

export function summarizeQuiz(answers: readonly QuizAnswer[]): QuizSummary {
  const byTactic: TacticResult[] = [];

  for (const id of PATTERN_IDS) {
    const mine = answers.filter((a) => a.answer === id);
    if (mine.length === 0) continue;

    const counts = new Map<PatternId, number>();
    for (const a of mine) {
      if (a.picked !== a.answer) counts.set(a.picked, (counts.get(a.picked) ?? 0) + 1);
    }
    const mistakenFor = [...counts.entries()]
      .map(([other, count]) => ({ id: other, count }))
      .sort((x, y) => y.count - x.count || PATTERN_IDS.indexOf(x.id) - PATTERN_IDS.indexOf(y.id));

    const correct = mine.filter((a) => a.picked === a.answer).length;
    byTactic.push({ id, asked: mine.length, correct, missed: mine.length - correct, mistakenFor });
  }

  const fooledBy = byTactic
    .filter((t) => t.missed > 0)
    .sort((x, y) => y.missed - x.missed || PATTERN_IDS.indexOf(x.id) - PATTERN_IDS.indexOf(y.id));

  return {
    score: answers.filter((a) => a.picked === a.answer).length,
    total: answers.length,
    byTactic,
    fooledBy,
    spotted: byTactic.filter((t) => t.missed === 0),
  };
}
