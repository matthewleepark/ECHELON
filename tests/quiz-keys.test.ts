import { describe, it, expect } from "vitest";
import { quizKeyAction } from "../lib/quiz/keys";

const open = { answered: false, optionCount: 7 };
const done = { answered: true, optionCount: 7 };

describe("quizKeyAction", () => {
  it("maps 1-7 to the seven options", () => {
    expect(quizKeyAction("1", open)).toEqual({ type: "pick", index: 0 });
    expect(quizKeyAction("7", open)).toEqual({ type: "pick", index: 6 });
  });

  it("ignores numbers past the last option, and 0", () => {
    expect(quizKeyAction("8", open)).toBeNull();
    expect(quizKeyAction("0", open)).toBeNull();
  });

  it("ignores other keys before answering", () => {
    expect(quizKeyAction("Enter", open)).toBeNull();
    expect(quizKeyAction("a", open)).toBeNull();
  });

  it("goes to the next card with Enter or the right arrow after answering", () => {
    expect(quizKeyAction("Enter", done)).toEqual({ type: "next" });
    expect(quizKeyAction("ArrowRight", done)).toEqual({ type: "next" });
  });

  it("can't change an answer once it's given", () => {
    expect(quizKeyAction("3", done)).toBeNull();
  });
});
