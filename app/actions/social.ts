"use server";

import { revalidatePath } from "next/cache";
import { applyCredits, InsufficientCredits } from "@/lib/economy/credits";
import { unlockCost } from "@/lib/economy/unlocks";
import { event, logEvent } from "@/lib/events/log";
import { createAdminClient } from "@/lib/supabase/server";
import { commitChange, loadProfile } from "@/lib/data/profile";
import { requireProfile } from "@/lib/data/session";
import { canSeeFullProfile, needsUnlockToConnect, tierGap } from "@/lib/social/gating";
import { conciergeNudge } from "@/lib/concierge/service";
import type { ActionResult } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function unlocksFor(viewerId: string, targetId: string) {
  const { data } = await createAdminClient()
    .from("unlocks")
    .select("viewer_tier, target_tier")
    .eq("viewer_id", viewerId)
    .eq("target_id", targetId);
  return data ?? [];
}

export async function purchaseUnlock(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const targetId = String(form.get("target_id") ?? "");
  if (!UUID.test(targetId)) return { error: "That member doesn't exist." };
  const viewer0 = await requireProfile();
  if (targetId === viewer0.id) return { error: "That's you." };

  for (let attempt = 0; attempt < 3; attempt++) {
    const viewer = attempt === 0 ? viewer0 : await loadProfile(viewer0.id);
    const target = await loadProfile(targetId);
    if (!viewer || !target) return { error: "That member no longer exists." };

    const unlocks = await unlocksFor(viewer.id, target.id);
    if (canSeeFullProfile({ viewerTier: viewer.tier, targetTier: target.tier, isSelf: false, unlocks })) {
      return { ok: "Already unlocked." };
    }
    const cost = unlockCost(viewer.tier, target.tier);
    let credits: number;
    try {
      credits = applyCredits(viewer.credits, -cost);
    } catch (error) {
      if (error instanceof InsufficientCredits) return { error: `You need ${cost} credits to unlock this profile.` };
      throw error;
    }
    const ok = await commitChange(
      viewer,
      { credits },
      {
        ledger: [{ delta: -cost, reason: "unlock", balance_after: credits }],
        events: [
          event("unlock_purchased", {
            gaps: tierGap(viewer.tier, target.tier),
            cost,
            viewer_tier: viewer.tier,
            target_tier: target.tier,
          }),
        ],
        unlock: { target_id: target.id, viewer_tier: viewer.tier, target_tier: target.tier, cost },
      },
    );
    if (ok) {
      revalidatePath("/", "layout");
      return { ok: `Unlocked for ${cost} credits.` };
    }
  }
  return { error: "Please try again." };
}

export async function requestConnection(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const targetId = String(form.get("target_id") ?? "");
  if (!UUID.test(targetId)) return { error: "That member doesn't exist." };
  const viewer = await requireProfile();
  const target = await loadProfile(targetId);
  if (!target || target.id === viewer.id) return { error: "You can't connect with that member." };

  if (needsUnlockToConnect(viewer.tier, target.tier)) {
    const unlocks = await unlocksFor(viewer.id, target.id);
    if (!canSeeFullProfile({ viewerTier: viewer.tier, targetTier: target.tier, isSelf: false, unlocks })) {
      return { error: "Unlock this profile before requesting a connection." };
    }
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("connections")
    .select("id")
    .or(
      `and(requester_id.eq.${viewer.id},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${viewer.id})`,
    )
    .maybeSingle();
  if (existing) return { error: "There's already a connection or request between you." };

  const { error } = await admin.from("connections").insert({ requester_id: viewer.id, addressee_id: target.id });
  if (error) return { error: "Couldn't send the request. Please try again." };
  await logEvent(viewer.id, "connection_requested", {
    gap: tierGap(viewer.tier, target.tier),
    upward: needsUnlockToConnect(viewer.tier, target.tier),
    viewer_tier: viewer.tier,
    target_tier: target.tier,
  });
  revalidatePath("/", "layout");
  return { ok: "Request sent." };
}

export async function respondToConnection(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const id = Number(form.get("connection_id"));
  const accept = form.get("decision") === "accept";
  const me = await requireProfile();

  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("connections")
    .select("id, requester_id, status")
    .eq("id", id)
    .eq("addressee_id", me.id)
    .maybeSingle();
  if (!conn || conn.status !== "pending") return { error: "That request is no longer pending." };

  await admin
    .from("connections")
    .update({ status: accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
    .eq("id", id);

  const requester = await loadProfile(conn.requester_id);
  await logEvent(me.id, accept ? "connection_accepted" : "connection_declined", {
    my_tier: me.tier,
    requester_tier: requester?.tier ?? null,
  });
  revalidatePath("/", "layout");
  return { ok: accept ? "Connected." : "Declined." };
}

export async function askConcierge(_prev: ActionResult, _form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const { text, limited } = await conciergeNudge(me);
  return limited ? { error: text } : { ok: text };
}
