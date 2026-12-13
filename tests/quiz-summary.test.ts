import { describe, it, expect } from "vitest";
import { summarizeQuiz, type QuizAnswer } from "../lib/quiz/summary";

describe("summarizeQuiz", () => {
  it("handles a perfect run", () => {
    const s = summarizeQuiz([
      { answer: "countdown", picked: "countdown" },
      { answer: "rank_drop", picked: "rank_drop" },
    ]);
    expect(s.score).toBe(2);
    expect(s.total).toBe(2);
    expect(s.fooledBy).toEqual([]);
    expect(s.spotted.map((t) => t.id)).toEqual(["countdown", "rank_drop"]);
  });

  it("counts misses per tactic and what they were mistaken for", () => {
    const answers: QuizAnswer[] = [
      { answer: "rival_overtake", picked: "rank_drop" },
      { answer: "rival_overtake", picked: "rank_drop" },
      { answer: "rival_overtake", picked: "rival_overtake" },
      { answer: "countdown", picked: "almost_next_tier" },
      { answer: "locked_profile", picked: "locked_profile" },
    ];
    const s = summarizeQuiz(answers);
    expect(s.score).toBe(2);
    expect(s.total).toBe(5);

    // Most missed first.
    expect(s.fooledBy.map((t) => t.id)).toEqual(["rival_overtake", "countdown"]);
    const rival = s.fooledBy[0];
    expect(rival).toMatchObject({ asked: 3, correct: 1, missed: 2 });
    expect(rival.mistakenFor).toEqual([{ id: "rank_drop", count: 2 }]);

    expect(s.spotted.map((t) => t.id)).toEqual(["locked_profile"]);
  });

  it("only lists tactics that came up, in the standard order", () => {
    const s = summarizeQuiz([
      { answer: "reset_shame", picked: "reset_shame" },
      { answer: "countdown", picked: "countdown" },
    ]);
    expect(s.byTactic.map((t) => t.id)).toEqual(["countdown", "reset_shame"]);
  });

  it("returns an empty summary for no answers", () => {
    const s = summarizeQuiz([]);
    expect(s).toMatchObject({ score: 0, total: 0, byTactic: [], fooledBy: [], spotted: [] });
  });
});
