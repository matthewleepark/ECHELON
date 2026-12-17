// Keyboard shortcuts for the quiz: number keys pick an answer, Enter or → goes to the next card.
// Pure function so it can be tested without a browser.

export type QuizKeyAction = { type: "pick"; index: number } | { type: "next" } | null;

export function quizKeyAction(key: string, state: { answered: boolean; optionCount: number }): QuizKeyAction {
  if (!state.answered) {
    if (!/^[1-9]$/.test(key)) return null;
    const index = Number(key) - 1;
    return index < state.optionCount ? { type: "pick", index } : null;
  }
  if (key === "Enter" || key === "ArrowRight") return { type: "next" };
  return null;
}
