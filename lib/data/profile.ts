import "server-only";
import { createAdminClient } from "../supabase/server";
import { resolveMissedCycle, type Account } from "../economy/dues";
import { statusScore, isTier, type Tier } from "../economy/tiers";
import { todayNumber } from "../economy/time";
import { event, type PendingEvent } from "../events/log";
import type { ConciergeCondition } from "../concierge/prompts";

export type ProfileRow = {
  id: string;
  display_name: string;
  credits: number;
  streak: number;
  total_dues_this_streak: number;
  status_score: number;
  tier: Tier;
  cycle_end_day: number;
  last_checkin: string | null;
  concierge_condition: ConciergeCondition;
  invite_code: string;
  invited_by: string | null;
  version: number;
  created_at: string;
};

export type LedgerEntry = { delta: number; reason: string; balance_after: number };

export function toAccount(row: ProfileRow): Account {
  return {
    credits: row.credits,
    streak: row.streak,
    totalDuesThisStreak: row.total_dues_this_streak,
    cycleEndDay: row.cycle_end_day,
    tier: row.tier,
  };
}

export function accountPatch(next: Account) {
  return {
    credits: next.credits,
    streak: next.streak,
    total_dues_this_streak: next.totalDuesThisStreak,
    status_score: statusScore(next.totalDuesThisStreak, next.streak),
    tier: next.tier,
    cycle_end_day: next.cycleEndDay,
  };
}

function parseRow(data: Record<string, unknown>): ProfileRow {
  const row = data as unknown as ProfileRow;
  if (!isTier(row.tier)) throw new Error(`Unknown tier ${row.tier}`);
  return { ...row, status_score: Number(row.status_score) };
}

export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await createAdminClient().from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? parseRow(data) : null;
}

// Applies a change atomically. Returns false if the profile changed since `row` was read.
export async function commitChange(
  row: ProfileRow,
  patch: Partial<ReturnType<typeof accountPatch>> & { last_checkin?: string },
  opts: {
    ledger?: LedgerEntry[];
    events?: PendingEvent[];
    dues?: { amount: number; cycle_end_day: number };
    unlock?: { target_id: string; viewer_tier: Tier; target_tier: Tier; cost: number };
  } = {},
): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("commit_economy_change", {
    p_user: row.id,
    p_expected_version: row.version,
    p_patch: patch,
    p_ledger: opts.ledger ?? [],
    p_events: opts.events ?? [],
    p_dues: opts.dues ?? null,
    p_unlock: opts.unlock ?? null,
  });
  if (error) throw new Error(error.message);
  return data === true;
}

// Events for a tier change, if there was one.
export function tierEvents(from: Tier, to: Tier): PendingEvent[] {
  return from === to ? [] : [event("tier_changed", { from, to })];
}

// Loads a profile and applies a missed dues deadline (streak reset) if one has passed.
// Retries if another request changed the profile at the same time.
export async function loadProfile(userId: string): Promise<ProfileRow | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await fetchProfile(userId);
    if (!row) return null;
    const today = todayNumber();
    if (today <= row.cycle_end_day) return row;

    const before = toAccount(row);
    const after = resolveMissedCycle(before, today);
    const events: PendingEvent[] = [];
    if (before.streak > 0 || before.totalDuesThisStreak > 0) {
      events.push(event("streak_reset", { lost_streak: before.streak, lost_dues: before.totalDuesThisStreak }));
    }
    events.push(...tierEvents(before.tier, after.tier));
    if (await commitChange(row, accountPatch(after), { events })) {
      return fetchProfile(userId);
    }
  }
  throw new Error("Could not load profile, please try again.");
}
