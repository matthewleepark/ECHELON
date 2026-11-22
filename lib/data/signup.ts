import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "../supabase/server";
import { DUES_CYCLE_DAYS, INVITE_REWARD, STARTING_CREDITS } from "../economy/constants";
import { applyCredits } from "../economy/credits";
import { todayNumber } from "../economy/time";
import { event, logEvent } from "../events/log";
import { commitChange, fetchProfile } from "./profile";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newInviteCode(): string {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join("");
}

export type SignupMetadata = {
  display_name?: string;
  consent_version?: string;
  age_confirmed?: boolean;
  invite_code?: string;
};

// Creates the member's profile the first time they sign in, from the consent they gave at signup.
// Returns false if consent or the 18+ confirmation is missing (no account without them).
export async function ensureProfile(user: User): Promise<boolean> {
  if (await fetchProfile(user.id)) return true;

  const meta = (user.user_metadata ?? {}) as SignupMetadata;
  if (!meta.consent_version || meta.age_confirmed !== true || !meta.display_name) return false;

  const admin = createAdminClient();
  let invitedBy: string | null = null;
  if (meta.invite_code) {
    const { data } = await admin.from("profiles").select("id").eq("invite_code", meta.invite_code).maybeSingle();
    invitedBy = data?.id ?? null;
  }

  // Random experiment condition, fixed for the life of the account.
  const condition = randomInt(2) === 0 ? "tiered" : "neutral";

  const { error } = await admin.from("profiles").insert({
    id: user.id,
    display_name: meta.display_name,
    credits: STARTING_CREDITS,
    cycle_end_day: todayNumber() + DUES_CYCLE_DAYS,
    concierge_condition: condition,
    invite_code: newInviteCode(),
    invited_by: invitedBy,
    consent_version: meta.consent_version,
    age_confirmed: true,
  });
  if (error) {
    if (error.code === "23505") return true; // a parallel request already created it
    throw new Error(error.message);
  }

  await admin
    .from("credits_ledger")
    .insert({ user_id: user.id, delta: STARTING_CREDITS, reason: "signup_bonus", balance_after: STARTING_CREDITS });
  await logEvent(user.id, "signup", { condition, invited: invitedBy !== null });

  if (invitedBy) await rewardInviter(invitedBy);
  return true;
}

async function rewardInviter(inviterId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const inviter = await fetchProfile(inviterId);
    if (!inviter) return;
    const credits = applyCredits(inviter.credits, INVITE_REWARD);
    const ok = await commitChange(
      inviter,
      { credits },
      {
        ledger: [{ delta: INVITE_REWARD, reason: "invite_bonus", balance_after: credits }],
        events: [event("invite_rewarded", { amount: INVITE_REWARD })],
      },
    );
    if (ok) return;
  }
}
