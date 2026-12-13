// "Spot it first": when a pressure appears, the player names the tactic before its label is
// revealed. The pressure itself is marked as a hidden tactic the whole time, so nothing is
// ever presented as neutral. Guesses stay in the browser.

import { PATTERN_IDS, type PatternId } from "@/content/patterns";
import { createRng, deriveSeed } from "../sim/rng";
import type { GameState } from "./game";

// Three options: the right answer and two others, in a seeded order.
export function spotChoices(answer: PatternId, seed: number, eventId: number): PatternId[] {
  const rng = createRng(deriveSeed(seed, 9000 + eventId, 0));
  const others = PATTERN_IDS.filter((p) => p !== answer);
  const pick: PatternId[] = [answer];
  while (pick.length < 3) {
    const p = others[Math.floor(rng.next() * others.length)];
    if (!pick.includes(p)) pick.push(p);
  }
  for (let i = pick.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [pick[i], pick[j]] = [pick[j], pick[i]];
  }
  return pick;
}

export function isAnswered(state: GameState, eventId: number): boolean {
  return state.guesses !== undefined && eventId in state.guesses;
}

// `guess` null means the player chose "Show me" without guessing.
export function guessPattern(state: GameState, eventId: number, guess: PatternId | null): GameState {
  if (isAnswered(state, eventId) || !state.pressures.some((p) => p.id === eventId)) return state;
  return { ...state, guesses: { ...(state.guesses ?? {}), [eventId]: guess } };
}

export function spotScore(state: GameState): { correct: number; answered: number; total: number } {
  const g = state.guesses ?? {};
  let correct = 0;
  let answered = 0;
  for (const p of state.pressures) {
    if (!(p.id in g)) continue;
    answered++;
    if (g[p.id] === p.patternId) correct++;
  }
  return { correct, answered, total: state.pressures.length };
}
