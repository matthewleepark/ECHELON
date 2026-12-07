// Lab run summary: 3-4 sentences written only from the numbers the browser computed.
// Reads the Anthropic key here only. Request bodies are never logged.

import Anthropic from "@anthropic-ai/sdk";
import { EXPLAIN_SYSTEM_PROMPT } from "@/lib/explain/prompt";
import {
  explainCacheKey,
  explainFallback,
  explainUserMessage,
  validateExplainRequest,
} from "@/lib/explain/request";
import { RateLimiter, ResponseCache } from "@/lib/guide/limits";

export const runtime = "nodejs";

const MODEL = "claude-haiku-5-5";
const MAX_BODY_BYTES = 2_000;

const limiter = new RateLimiter(20, 10 * 60_000); // 20 summaries per 10 minutes per IP
const cache = new ResponseCache(200);
let client: Anthropic | null = null;

type ExplainResponse = { text: string; source: "ai" | "fallback"; reason?: string };

function json(body: ExplainResponse | { error: string }, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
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
  const parsed = validateExplainRequest(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const run = parsed.value;
  const fallback = (reason: string): ExplainResponse => ({ text: explainFallback(run), source: "fallback", reason });

  const key = explainCacheKey(run);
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
      system: EXPLAIN_SYSTEM_PROMPT,
      messages: [{ role: "user", content: explainUserMessage(run) }],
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
    console.error(error instanceof Anthropic.APIError ? `explain API error ${error.status}` : "explain call failed");
    return json(fallback("api_error"));
  }
}
