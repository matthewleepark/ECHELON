import type { PatternCard } from "@/content/patterns";

// What the Game shows when the AI is unavailable (no key, API error, rate limit):
// the pattern card's own written explanation. The Game works fully on this alone.
export function fallbackText(card: PatternCard): string {
  const ex = card.examples[0];
  return `${card.whatItDoes} ${card.whyItWorks}${ex ? ` For example, ${ex.app}: ${ex.example}` : ""}`;
}
