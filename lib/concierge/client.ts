import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { fallbackLine, systemPrompt, type ConciergeCondition } from "./prompts";
import { standingMessage, type ConciergeKind, type StandingFacts } from "./context";

const MODEL = "claude-haiku-5-5"; // CLAUDE.md: cheap and fast concierge model

let client: Anthropic | null = null;

// Returns the concierge's line, or a fixed fallback line if the API is unavailable.
// `source` tells the caller which one was used, so research events can record it.
export async function generateConciergeLine(
  facts: StandingFacts,
  condition: ConciergeCondition,
  kind: ConciergeKind,
): Promise<{ text: string; source: "ai" | "fallback" }> {
  const fallback = { text: fallbackLine(facts.tier, condition), source: "fallback" as const };
  if (!process.env.ANTHROPIC_API_KEY) return fallback;

  client ??= new Anthropic({ timeout: 15_000, maxRetries: 1 });
  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      system: systemPrompt(facts.tier, condition),
      messages: [{ role: "user", content: standingMessage(facts, kind) }],
    });
    if (response.stop_reason === "refusal") return fallback;
    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join(" ")
      .trim();
    return text ? { text, source: "ai" } : fallback;
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.error(`concierge API error ${error.status}: ${error.message}`);
    } else {
      console.error("concierge call failed", error);
    }
    return fallback;
  }
}
