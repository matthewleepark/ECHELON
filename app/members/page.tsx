import Link from "next/link";
import { requireProfile } from "@/lib/data/session";
import { leaderboard, myUnlocks } from "@/lib/data/members";
import { canSeeFullProfile } from "@/lib/social/gating";
import { unlockCost } from "@/lib/economy/unlocks";
import { Shell } from "@/components/Shell";
import { TierBadge } from "@/components/TierBadge";

export const dynamic = "force-dynamic";

export default async function Members() {
  const me = await requireProfile();
  const [members, unlocks] = await Promise.all([leaderboard(), myUnlocks(me.id)]);

  return (
    <Shell me={me}>
      <p className="eyebrow">The registry</p>
      <h1 className="mt-2 font-display text-5xl font-semibold">Members by standing</h1>
      <p className="mt-2 text-mute">
        Members at your tier or below are open to you. Those above must be unlocked.
      </p>

      <ol className="mt-8 space-y-2">
        {members.map((m, i) => {
          const isSelf = m.id === me.id;
          const visible = canSeeFullProfile({
            viewerTier: me.tier,
            targetTier: m.tier,
            isSelf,
            unlocks: unlocks.filter((u) => u.target_id === m.id),
          });
          return (
            <li key={m.id}>
              <Link
                href={`/u/${m.id}`}
                className={`flex items-center gap-4 rounded-xl border px-4 py-3 transition hover:border-gold ${
                  isSelf ? "border-gold/60 bg-gold/5" : "border-line bg-panel/60"
                }`}
              >
                <span className="w-8 text-right font-display text-xl text-mute tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {m.display_name} {isSelf && <span className="text-xs text-gold">(you)</span>}
                </span>
                <TierBadge tier={m.tier} />
                {visible ? (
                  <span className="hidden w-40 text-right text-sm text-mute tabular-nums sm:block">
                    Score {Math.round(m.status_score)} · Streak {m.streak}
                  </span>
                ) : (
                  <span className="hidden w-40 text-right text-sm text-gold sm:block">
                    🔒 {unlockCost(me.tier, m.tier)} to unlock
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </Shell>
  );
}
