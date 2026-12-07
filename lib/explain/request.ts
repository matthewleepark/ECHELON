// /api/explain: plain-language summary of one Lab run, written only from computed numbers.
// The request is numbers and fixed labels only, validated against an allowlist.

import { RESPONSIVE_MIX } from "../sim/runner";
import { strategyLabel } from "../sim/strategies";

// Every strategy label the Lab can show (the responsive mix includes the pre-registered seven).
export const EXPLAIN_STRATEGIES = RESPONSIVE_MIX.map(strategyLabel);

export type ExplainRequest = {
  rules: {
    multiplier: number;
    cycleDays: number;
    minDues: number;
    resetMode: "wipe" | "halve";
    streakFreezes: number;
    maxDues: number | null;
  };
  players: number;
  days: number;
  gini: number;
  top10: number;
  sovereigns: number;
  resets: number;
  sovereignDay: Record<string, number | null>; // median day each strategy first reached Sovereign
};

type Result = { ok: true; value: ExplainRequest } | { ok: false; error: string };

const num = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

function onlyKeys(o: Record<string, unknown>, allowed: string[]): string | null {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) return k;
  return null;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function validateExplainRequest(body: unknown): Result {
  if (!isObject(body)) return { ok: false, error: "Expected an object" };
  const extra = onlyKeys(body, ["rules", "players", "days", "gini", "top10", "sovereigns", "resets", "sovereignDay"]);
  if (extra) return { ok: false, error: `Unknown field: ${extra}` };

  const r = body.rules;
  if (!isObject(r)) return { ok: false, error: "Bad rules" };
  const extraRule = onlyKeys(r, ["multiplier", "cycleDays", "minDues", "resetMode", "streakFreezes", "maxDues"]);
  if (extraRule) return { ok: false, error: `Unknown rule: ${extraRule}` };
  if (!num(r.multiplier, 0, 5)) return { ok: false, error: "Bad multiplier" };
  if (!num(r.cycleDays, 1, 60) || !Number.isInteger(r.cycleDays)) return { ok: false, error: "Bad cycleDays" };
  if (!num(r.minDues, 1, 10_000)) return { ok: false, error: "Bad minDues" };
  if (r.resetMode !== "wipe" && r.resetMode !== "halve") return { ok: false, error: "Bad resetMode" };
  if (!num(r.streakFreezes, 0, 100) || !Number.isInteger(r.streakFreezes)) return { ok: false, error: "Bad streakFreezes" };
  if (r.maxDues !== null && !num(r.maxDues, 1, 1_000_000)) return { ok: false, error: "Bad maxDues" };

  if (!num(body.players, 1, 10_000) || !num(body.days, 1, 1000)) return { ok: false, error: "Bad size" };
  if (!num(body.gini, 0, 1) || !num(body.top10, 0, 1)) return { ok: false, error: "Bad inequality" };
  if (!num(body.sovereigns, 0, 10_000) || !num(body.resets, 0, 10_000_000)) return { ok: false, error: "Bad counts" };

  const sd = body.sovereignDay;
  if (!isObject(sd)) return { ok: false, error: "Bad sovereignDay" };
  const badStrategy = onlyKeys(sd, EXPLAIN_STRATEGIES);
  if (badStrategy) return { ok: false, error: `Unknown strategy: ${badStrategy}` };
  for (const v of Object.values(sd)) if (v !== null && !num(v, 0, 1000)) return { ok: false, error: "Bad day" };

  return {
    ok: true,
    value: {
      rules: {
        multiplier: r.multiplier,
        cycleDays: r.cycleDays,
        minDues: r.minDues,
        resetMode: r.resetMode,
        streakFreezes: r.streakFreezes,
        maxDues: r.maxDues as number | null,
      },
      players: body.players,
      days: body.days,
      gini: body.gini,
      top10: body.top10,
      sovereigns: body.sovereigns,
      resets: body.resets,
      sovereignDay: sd as Record<string, number | null>,
    },
  };
}

const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

// Same numbers -> same key, so repeat runs (same settings and seed) hit the cache.
export function explainCacheKey(r: ExplainRequest): string {
  return JSON.stringify({ ...r, gini: round(r.gini), top10: round(r.top10) });
}

export function explainUserMessage(r: ExplainRequest): string {
  const days = Object.entries(r.sovereignDay)
    .map(([s, d]) => `- ${s}: ${d === null ? "never reached Sovereign" : `median day ${d}`}`)
    .join("\n");
  return `Simulation settings
- ${r.players} simulated players, ${r.days} days, equal mix of fixed strategies
- Streak multiplier ${r.rules.multiplier} (the game's default is 0.25)
- Dues every ${r.rules.cycleDays} days, minimum ${r.rules.minDues} credits${r.rules.maxDues === null ? "" : `, maximum ${r.rules.maxDues}`}
- A missed cycle ${r.rules.resetMode === "halve" ? "halves" : "wipes"} the streak; streak freezes per player: ${r.rules.streakFreezes}

Results at the end
- Gini coefficient of status: ${round(r.gini)} (0 = equal, 1 = one player holds everything)
- Top 10% of players hold ${Math.round(r.top10 * 100)}% of all status
- Players at Sovereign (top tier): ${r.sovereigns} of ${r.players}
- Streaks lost during the run: ${r.resets}
Days to reach Sovereign by strategy:
${days}

Summarize this run.`;
}

// Used when the AI is unavailable. Built only from the numbers.
export function explainFallback(r: ExplainRequest): string {
  const reached = Object.entries(r.sovereignDay).filter((e): e is [string, number] => e[1] !== null);
  const fastest = reached.sort((a, b) => a[1] - b[1])[0];
  return (
    `With a streak multiplier of ${r.rules.multiplier}, the top 10% of ${r.players} players ended up holding ` +
    `${Math.round(r.top10 * 100)}% of all status (Gini ${round(r.gini)}). ` +
    `${r.sovereigns} players finished at Sovereign and ${r.resets} streaks were lost over ${r.days} days. ` +
    (fastest ? `The fastest strategy to Sovereign was ${fastest[0]}, at a median of day ${fastest[1]}.` : "No strategy reached Sovereign.")
  );
}
