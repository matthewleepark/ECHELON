// Validation for /api/guide. Only structured game context is accepted: no free text,
// no identifiers. Unknown fields are rejected so nothing else can ride along.

import { isPatternId, type PatternId } from "@/content/patterns";
import { isTier, type Tier } from "../economy/tiers";
import { GAME_DAYS } from "../game/game";

export type GuideRequest = {
  patternId: PatternId;
  tier: Tier;
  streak: number;
  day: number;
  creditsSpentOnStatus?: number;
};

const ALLOWED = new Set(["patternId", "tier", "streak", "day", "creditsSpentOnStatus"]);

function isIntIn(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

export function validateGuideRequest(body: unknown): { ok: true; value: GuideRequest } | { ok: false; error: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, error: "Expected an object" };
  const b = body as Record<string, unknown>;
  for (const key of Object.keys(b)) if (!ALLOWED.has(key)) return { ok: false, error: `Unknown field: ${key}` };
  if (!isPatternId(b.patternId)) return { ok: false, error: "Unknown patternId" };
  if (typeof b.tier !== "string" || !isTier(b.tier)) return { ok: false, error: "Unknown tier" };
  if (!isIntIn(b.streak, 0, 1000)) return { ok: false, error: "Bad streak" };
  if (!isIntIn(b.day, 1, GAME_DAYS)) return { ok: false, error: "Bad day" };
  if (b.creditsSpentOnStatus !== undefined && !isIntIn(b.creditsSpentOnStatus, 0, 1_000_000)) {
    return { ok: false, error: "Bad creditsSpentOnStatus" };
  }
  return {
    ok: true,
    value: {
      patternId: b.patternId,
      tier: b.tier,
      streak: b.streak,
      day: b.day,
      ...(b.creditsSpentOnStatus !== undefined ? { creditsSpentOnStatus: b.creditsSpentOnStatus as number } : {}),
    },
  };
}

export type TierBucket = "starting" | "middle" | "top";

export function tierBucket(tier: Tier): TierBucket {
  if (tier === "Commoner") return "starting";
  if (tier === "Gentry" || tier === "Aristocrat") return "middle";
  return "top";
}

// Responses are cached by (pattern, tier bucket), so the model only ever sees those two
// things. Streak and day are validated but not sent to the model; a cached answer must
// be accurate for every player in the same bucket.
export function cacheKey(patternId: PatternId, tier: Tier): string {
  return `${patternId}:${tierBucket(tier)}`;
}
