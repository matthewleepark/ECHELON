// Pattern Guide: explains one pressure tactic in 2-3 sentences.
// The only place the Anthropic key is read. Request bodies are never logged.

import Anthropic from "@anthropic-ai/sdk";
import { PATTERNS } from "@/content/patterns";
import { fallbackText } from "@/lib/guide/fallback";
import { RateLimiter, ResponseCache } from "@/lib/guide/limits";
import { GUIDE_SYSTEM_PROMPT, guideUserMessage } from "@/lib/guide/prompt";
import { cacheKey, tierBucket, validateGuideRequest } from "@/lib/guide/request";

export const runtime = "nodejs";

const MODEL = "claude-haiku-5-5";
const MAX_BODY_BYTES = 1_000;

const limiter = new RateLimiter(30, 10 * 60_000); // 30 calls per 10 minutes per IP
const cache = new ResponseCache(100);
let client: Anthropic | null = null;

type GuideResponse = { text: string; source: "ai" | "fallback"; reason?: string };

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

function json(body: GuideResponse | { error: string }, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: "Request too large" }, 413);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const parsed = validateGuideRequest(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const { patternId, tier } = parsed.value;
  const card = PATTERNS[patternId];
  const fallback = (reason: string): GuideResponse => ({ text: fallbackText(card), source: "fallback", reason });

  const key = cacheKey(patternId, tier);
  const cached = cache.get(key);
  if (cached) return json({ text: cached, source: "ai" });

  if (!limiter.take(clientIp(req))) return json(fallback("rate_limited"), 429);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return json(fallback("no_api_key"));

  client ??= new Anthropic({ apiKey, timeout: 15_000, maxRetries: 1 });
  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1000,
      output_config: { effort: "low" },
      system: GUIDE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: guideUserMessage(card, tierBucket(tier)) }],
    });
    if (response.stop_reason === "refusal") return json(fallback("refusal"));
    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join(" ")
      .trim();
    if (!text) return json(fallback("empty"));
    cache.set(key, text);
    return json({ text, source: "ai" });
  } catch (error) {
    // Log the status only, never the request.
    console.error(
      error instanceof Anthropic.APIError ? `guide API error ${error.status}` : "guide call failed",
    );
    return json(fallback("api_error"));
  }
}
