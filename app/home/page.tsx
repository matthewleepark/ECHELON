import { headers } from "next/headers";
import { requireProfile } from "@/lib/data/session";
import { dailyGreeting } from "@/lib/concierge/service";
import { createAdminClient } from "@/lib/supabase/server";
import { DUES_CYCLE_DAYS, CHECKIN_REWARD, INVITE_REWARD } from "@/lib/economy/constants";
import { msUntilEndOfDay, pacificDate, todayNumber } from "@/lib/economy/time";
import { nextTier } from "@/lib/economy/tiers";
import { checkIn } from "@/app/actions/economy";
import { askConcierge } from "@/app/actions/social";
import { Shell } from "@/components/Shell";
import { TierBadge } from "@/components/TierBadge";
import { Countdown } from "@/components/Countdown";
import { DuesForm } from "@/components/DuesForm";
import { ActionForm } from "@/components/ActionForm";

export const dynamic = "force-dynamic";

const REASONS: Record<string, string> = {
  signup_bonus: "Welcome gift",
  checkin: "Daily check-in",
  invite_bonus: "Invite bonus",
  dues: "Dues paid",
  unlock: "Profile unlocked",
};

export default async function Home() {
  const me = await requireProfile();
  const [greeting, ledger] = await Promise.all([
    dailyGreeting(me),
    createAdminClient()
      .from("credits_ledger")
      .select("id, delta, reason, created_at")
      .eq("user_id", me.id)
      .order("created_at", { ascending: false })
      .limit(6)
      .then((r) => r.data ?? []),
  ]);

  const deadline = Date.now() + msUntilEndOfDay(me.cycle_end_day);
  const windowOpen = todayNumber() > me.cycle_end_day - DUES_CYCLE_DAYS;
  const checkedIn = me.last_checkin === pacificDate();
  const next = nextTier(me.status_score);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin") ?? "";
  const inviteLink = `${site}/signup?invite=${me.invite_code}`;

  return (
    <Shell me={me}>
      <section className="panel relative overflow-hidden" aria-label="Your concierge">
        <p className="eyebrow">Your concierge</p>
        <blockquote className="mt-3 font-display text-2xl leading-snug sm:text-3xl">“{greeting}”</blockquote>
        <ActionForm action={askConcierge} label="Ask for advice" buttonClass="btn-ghost mt-4 text-xs" messageClass="text-base font-display" />
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <section className="panel md:col-span-2">
          <p className="eyebrow">Your standing</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <TierBadge tier={me.tier} size="lg" />
            <span className="text-mute">
              Streak <strong className="text-cream">{me.streak}</strong> · Score{" "}
              <strong className="text-cream">{Math.round(me.status_score)}</strong>
            </span>
          </div>
          {next ? (
            <p className="mt-3 text-sm text-mute">
              {next.pointsNeeded} status points to <TierBadge tier={next.tier} />
            </p>
          ) : (
            <p className="mt-3 text-sm text-tier-sovereign">You stand at the very top. Keep it that way.</p>
          )}

          <hr className="my-5 border-line" />

          <p className="eyebrow">Dues</p>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <Countdown deadline={deadline} />
            <span className="text-xs text-mute">until your streak resets</span>
          </div>
          <div className="mt-4">
            {windowOpen ? (
              <DuesForm credits={me.credits} streak={me.streak} totalDues={me.total_dues_this_streak} tier={me.tier} />
            ) : (
              <p className="text-sm text-ok">
                Paid for this cycle. Your next payment window opens in{" "}
                {me.cycle_end_day - DUES_CYCLE_DAYS - todayNumber() + 1} day(s).
              </p>
            )}
          </div>
        </section>

        <div className="space-y-6">
          <section className="panel">
            <p className="eyebrow">Credits</p>
            <p className="mt-2 font-display text-5xl font-semibold tabular-nums">
              <span className="text-gold">✦</span> {me.credits}
            </p>
            <div className="mt-4">
              {checkedIn ? (
                <p className="text-sm text-mute">Checked in today. Come back tomorrow for +{CHECKIN_REWARD}.</p>
              ) : (
                <ActionForm action={checkIn} label={`Daily check-in  +${CHECKIN_REWARD}`} buttonClass="btn-gold w-full" />
              )}
            </div>
          </section>

          <section className="panel">
            <p className="eyebrow">Sponsor a member</p>
            <p className="mt-2 text-sm text-mute">Earn {INVITE_REWARD} credits when someone joins with your link.</p>
            <input readOnly value={inviteLink} aria-label="Your invite link" className="field mt-3 text-xs" />
          </section>
        </div>
      </div>

      <section className="panel mt-6">
        <p className="eyebrow">Recent activity</p>
        <ul className="mt-3 divide-y divide-line">
          {ledger.map((row) => (
            <li key={row.id} className="flex justify-between py-2 text-sm">
              <span className="text-mute">{REASONS[row.reason] ?? row.reason}</span>
              <span className={`tabular-nums ${row.delta > 0 ? "text-ok" : "text-cream"}`}>
                {row.delta > 0 ? "+" : ""}
                {row.delta}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
