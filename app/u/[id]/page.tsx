import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/data/session";
import { loadProfile } from "@/lib/data/profile";
import { createAdminClient } from "@/lib/supabase/server";
import { canSeeFullProfile, needsUnlockToConnect, tierGap } from "@/lib/social/gating";
import { unlockCost } from "@/lib/economy/unlocks";
import { logEvent } from "@/lib/events/log";
import { purchaseUnlock, requestConnection } from "@/app/actions/social";
import { Shell } from "@/components/Shell";
import { TierBadge } from "@/components/TierBadge";
import { ActionForm } from "@/components/ActionForm";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MemberProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const me = await requireProfile();
  const target = id === me.id ? me : await loadProfile(id);
  if (!target) notFound();

  const admin = createAdminClient();
  const [{ data: unlocks }, { data: connection }] = await Promise.all([
    admin.from("unlocks").select("viewer_tier, target_tier").eq("viewer_id", me.id).eq("target_id", target.id),
    admin
      .from("connections")
      .select("status, requester_id")
      .or(
        `and(requester_id.eq.${me.id},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${me.id})`,
      )
      .maybeSingle(),
  ]);

  const isSelf = target.id === me.id;
  const visible = canSeeFullProfile({ viewerTier: me.tier, targetTier: target.tier, isSelf, unlocks: unlocks ?? [] });
  if (!visible) await logEvent(me.id, "locked_profile_viewed", { gap: tierGap(me.tier, target.tier) });

  const cost = unlockCost(me.tier, target.tier);
  const memberSince = new Date(target.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric" });

  return (
    <Shell me={me}>
      <section className="panel text-center">
        <TierBadge tier={target.tier} size="lg" />
        <h1 className="mt-4 font-display text-5xl font-semibold">{target.display_name}</h1>
        <p className="mt-1 text-sm text-mute">Member since {memberSince}</p>

        <dl className={`mx-auto mt-8 grid max-w-md grid-cols-3 gap-4 ${visible ? "" : "locked"}`} aria-hidden={!visible}>
          <div>
            <dt className="text-xs uppercase tracking-widest text-mute">Score</dt>
            <dd className="font-display text-3xl">{visible ? Math.round(target.status_score) : "000"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-widest text-mute">Streak</dt>
            <dd className="font-display text-3xl">{visible ? target.streak : "00"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-widest text-mute">Dues paid</dt>
            <dd className="font-display text-3xl">{visible ? target.total_dues_this_streak : "000"}</dd>
          </div>
        </dl>

        {!isSelf && (
          <div className="mx-auto mt-8 max-w-sm space-y-4">
            {!visible && (
              <div>
                <p className="mb-3 text-sm text-mute">
                  {target.display_name} stands {tierGap(me.tier, target.tier)} tier(s) above you. Their standing is
                  private to those below.
                </p>
                <ActionForm
                  action={purchaseUnlock}
                  hidden={{ target_id: target.id }}
                  label={`Unlock for ✦ ${cost}`}
                  buttonClass="btn-gold w-full"
                />
              </div>
            )}
            {connection ? (
              <p className="text-sm text-mute">
                {connection.status === "accepted"
                  ? "You are connected."
                  : connection.status === "pending"
                    ? connection.requester_id === me.id
                      ? "Connection request sent."
                      : "They asked to connect. See Connections."
                    : "This connection was declined."}
              </p>
            ) : visible || !needsUnlockToConnect(me.tier, target.tier) ? (
              <ActionForm
                action={requestConnection}
                hidden={{ target_id: target.id }}
                label="Request a connection"
                buttonClass="btn-ghost w-full"
              />
            ) : null}
          </div>
        )}
      </section>
    </Shell>
  );
}
