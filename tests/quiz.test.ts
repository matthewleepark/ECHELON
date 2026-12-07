import { describe, it, expect } from "vitest";
import { buildQuiz } from "../lib/quiz/quiz";
import { PATTERN_IDS, PATTERNS } from "../content/patterns";

describe("buildQuiz", () => {
  const total = PATTERN_IDS.reduce((n, id) => n + PATTERNS[id].examples.length, 0);

  it("asks about every sourced example once", () => {
    const q = buildQuiz(3);
    expect(q).toHaveLength(total);
    expect(new Set(q.map((x) => x.source + x.app + x.answer)).size).toBe(total);
    for (const x of q) expect(x.source).toMatch(/^https:\/\//);
  });

  it("gives 4 different options including the answer", () => {
    for (const x of buildQuiz(3)) {
      expect(x.options).toHaveLength(4);
      expect(new Set(x.options).size).toBe(4);
      expect(x.options).toContain(x.answer);
    }
  });

  it("is deterministic for a seed and shuffles between seeds", () => {
    expect(buildQuiz(5)).toEqual(buildQuiz(5));
    expect(buildQuiz(5).map((x) => x.app)).not.toEqual(buildQuiz(6).map((x) => x.app));
  });
});
