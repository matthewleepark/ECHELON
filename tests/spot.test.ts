import { describe, it, expect } from "vitest";
import { newGame, nextDay, type GameState } from "../lib/game/game";
import { guessPattern, spotChoices, spotScore, isAnswered } from "../lib/game/spot";

function firstEvent(g: GameState) {
  return g.pressures[0];
}

describe("spotChoices", () => {
  it("gives three different options that include the right answer", () => {
    for (let id = 0; id < 30; id++) {
      const c = spotChoices("countdown", 5, id);
      expect(c).toHaveLength(3);
      expect(new Set(c).size).toBe(3);
      expect(c).toContain("countdown");
    }
  });

  it("is deterministic and doesn't always put the answer first", () => {
    expect(spotChoices("rank_drop", 9, 4)).toEqual(spotChoices("rank_drop", 9, 4));
    const firsts = new Set(Array.from({ length: 30 }, (_, i) => spotChoices("rank_drop", 9, i)[0]));
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe("guessing", () => {
  it("records one guess per pressure and scores it", () => {
    const g = newGame(7, "standard", { spot: true });
    expect(g.spot).toBe(true);
    const e = firstEvent(g);
    const right = guessPattern(g, e.id, e.patternId);
    expect(isAnswered(right, e.id)).toBe(true);
    expect(spotScore(right)).toMatchObject({ correct: 1, answered: 1 });
    // a second guess for the same pressure is ignored
    const again = guessPattern(right, e.id, "reset_shame");
    expect(again).toBe(right);
  });

  it("a wrong guess or 'show me' counts as answered but not correct", () => {
    const g = newGame(7, "standard", { spot: true });
    const e = firstEvent(g);
    const wrong = guessPattern(g, e.id, e.patternId === "countdown" ? "rank_drop" : "countdown");
    expect(spotScore(wrong)).toMatchObject({ correct: 0, answered: 1 });
    const shown = guessPattern(g, e.id, null);
    expect(spotScore(shown)).toMatchObject({ correct: 0, answered: 1 });
  });

  it("total counts every pressure shown so far", () => {
    let g = newGame(7, "standard", { spot: true });
    g = nextDay(nextDay(g));
    expect(spotScore(g).total).toBe(g.pressures.length);
  });

  it("is off in a normal game", () => {
    expect(newGame(7).spot).toBeUndefined();
  });
});
