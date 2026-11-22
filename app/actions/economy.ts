"use server";

import { revalidatePath } from "next/cache";
import { MIN_DUES } from "@/lib/economy/constants";
import { checkIn as checkInRule, InsufficientCredits } from "@/lib/economy/credits";
import { payDues as payDuesRule, DuesError } from "@/lib/economy/dues";
import { pacificDate, todayNumber } from "@/lib/economy/time";
import { event } from "@/lib/events/log";
import { accountPatch, commitChange, loadProfile, tierEvents, toAccount, type ProfileRow } from "@/lib/data/profile";
import { requireProfile } from "@/lib/data/session";
import type { ActionResult } from "./types";

const BUSY = "Something else changed your account at the same moment. Please try again.";

// Runs `attempt` against a fresh profile up to 3 times if another request commits first.
async function withProfile(
  attempt: (row: ProfileRow) => Promise<ActionResult | "conflict">,
): Promise<ActionResult> {
  const first = await requireProfile();
  let row: ProfileRow | null = first;
  for (let i = 0; i < 3 && row; i++) {
    const result = await attempt(row);
    if (result !== "conflict") {
      revalidatePath("/", "layout");
      return result;
    }
    row = await loadProfile(first.id);
  }
  return { error: BUSY };
}

export async function checkIn(_prev: ActionResult, _form: FormData): Promise<ActionResult> {
  return withProfile(async (row) => {
    const result = checkInRule(row.credits, row.last_checkin, pacificDate());
    if (!result.awarded) return { error: "You already checked in today. Come back tomorrow." };
    const ok = await commitChange(
      row,
      { credits: result.balance, last_checkin: result.lastCheckin! },
      {
        ledger: [{ delta: result.balance - row.credits, reason: "checkin", balance_after: result.balance }],
        events: [event("checkin", { tier: row.tier })],
      },
    );
    return ok ? { ok: `+${result.balance - row.credits} credits` } : "conflict";
  });
}

export async function payDues(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const amount = Math.floor(Number(form.get("amount")));
  if (!Number.isFinite(amount)) return { error: "Enter a whole number of credits." };

  return withProfile(async (row) => {
    const before = toAccount(row);
    let after;
    try {
      after = payDuesRule(before, amount, todayNumber());
    } catch (error) {
      if (error instanceof InsufficientCredits) return { error: "You don't have enough credits for that." };
      if (error instanceof DuesError) return { error: error.message };
      throw error;
    }
    const ok = await commitChange(row, accountPatch(after), {
      ledger: [{ delta: -amount, reason: "dues", balance_after: after.credits }],
      events: [
        event("dues_paid", { amount, over_minimum: amount - MIN_DUES, streak_after: after.streak, tier: before.tier }),
        ...tierEvents(before.tier, after.tier),
      ],
      dues: { amount, cycle_end_day: before.cycleEndDay },
    });
    if (!ok) return "conflict";
    return {
      ok:
        after.tier !== before.tier
          ? `Dues paid. You have risen to ${after.tier}.`
          : `Dues paid. Streak is now ${after.streak}.`,
    };
  });
}
