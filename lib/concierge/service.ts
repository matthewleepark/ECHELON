import "server-only";
import { createAdminClient } from "../supabase/server";
import { msUntilEndOfDay, pacificDate } from "../economy/time";
import { logEvent } from "../events/log";
import type { ProfileRow } from "../data/profile";
import { canSendConcierge, type ConciergeKind, type StandingFacts } from "./context";
import { fallbackLine } from "./prompts";
import { generateConciergeLine } from "./client";

type Usage = { count: number; greeting: string | null; greeting_tier: string | null };

function factsFor(row: ProfileRow): StandingFacts {
  return {
    tier: row.tier,
    streak: row.streak,
    credits: row.credits,
    statusScore: row.status_score,
    daysUntilDuesDeadline: Math.floor(msUntilEndOfDay(row.cycle_end_day) / 86_400_000),
    checkedInToday: row.last_checkin === pacificDate(),
  };
}

async function getUsage(userId: string, day: string): Promise<Usage> {
  const { data } = await createAdminClient()
    .from("concierge_usage")
    .select("count, greeting, greeting_tier")
    .eq("user_id", userId)
    .eq("day", day)
    .maybeSingle();
  return data ?? { count: 0, greeting: null, greeting_tier: null };
}

async function produce(row: ProfileRow, kind: ConciergeKind, usage: Usage, day: string) {
  if (!canSendConcierge(usage.count)) {
    return { text: fallbackLine(row.tier, row.concierge_condition), limited: true };
  }
  const line = await generateConciergeLine(factsFor(row), row.concierge_condition, kind);
  const update =
    kind === "greeting"
      ? { count: usage.count + 1, greeting: line.text, greeting_tier: row.tier }
      : { count: usage.count + 1, greeting: usage.greeting, greeting_tier: usage.greeting_tier };
  await createAdminClient()
    .from("concierge_usage")
    .upsert({ user_id: row.id, day, ...update }, { onConflict: "user_id,day" });
  await logEvent(row.id, "concierge_shown", {
    kind,
    tier: row.tier,
    condition: row.concierge_condition,
    source: line.source,
  });
  return { text: line.text, limited: false };
}

// The daily greeting: generated once per day (and again if the tier changes), then cached.
export async function dailyGreeting(row: ProfileRow): Promise<string> {
  const day = pacificDate();
  const usage = await getUsage(row.id, day);
  if (usage.greeting && usage.greeting_tier === row.tier) return usage.greeting;
  return (await produce(row, "greeting", usage, day)).text;
}

// A fresh nudge on request. Counts toward the 10-per-day limit.
export async function conciergeNudge(row: ProfileRow): Promise<{ text: string; limited: boolean }> {
  const day = pacificDate();
  return produce(row, "nudge", await getUsage(row.id, day), day);
}
