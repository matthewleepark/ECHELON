import "server-only";
import { createAdminClient } from "../supabase/server";

// The ONLY way to write to `events` (CLAUDE.md). Props must never hold names, emails, or user-written text.
// Economy changes pass their events to commit_economy_change instead, so they land in the same transaction.

export type EventType =
  | "signup"
  | "checkin"
  | "dues_paid"
  | "streak_reset"
  | "tier_changed"
  | "unlock_purchased"
  | "locked_profile_viewed"
  | "connection_requested"
  | "connection_accepted"
  | "connection_declined"
  | "invite_rewarded"
  | "concierge_shown"
  | "account_deleted";

export type EventProps = Record<string, string | number | boolean | null>;

export type PendingEvent = { type: EventType; props?: EventProps };

export function event(type: EventType, props: EventProps = {}): PendingEvent {
  return { type, props };
}

export async function logEvent(userId: string | null, type: EventType, props: EventProps = {}) {
  const { error } = await createAdminClient().from("events").insert({ user_id: userId, type, props });
  if (error) console.error("event log failed", type, error.message);
}
