import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { DEFAULT_RULES } from "@/lib/economy/rules";
import { TIERS } from "@/lib/economy/tiers";
import { GAME_DAYS, RIVAL_COUNT } from "@/lib/game/game";
import { RESPONSIVE_MIX } from "@/lib/sim/runner";
import { DEFAULT_RESPONSE, STRATEGY_INFO, strategyLabel } from "@/lib/sim/strategies";
import { SENSITIVITY_PARAMS, NEGLIGIBLE } from "@/lib/sim/sensitivity";

export const metadata: Metadata = { title: "Methods · Echelon" };

// Every number on this page is imported from the code, so the page can't drift from what runs.
const r = DEFAULT_RULES;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="panel" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-3xl font-semibold">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-mute [&_strong]:text-cream">{children}</div>
    </section>
  );
}

export default function MethodsPage() {
  const responsiveOnly = RESPONSIVE_MIX.filter((s) => s.kind === "climber" || s.kind === "nudgeable");
  const fixed = RESPONSIVE_MIX.filter((s) => !responsiveOnly.includes(s));
  return (
    <div className="mx-auto max-w-4xl px-4">
      <SiteHeader />
      <main className="space-y-6 pt-8">
        <div>
          <p className="eyebrow">Methods</p>
          <h1 className="mt-2 font-display text-5xl font-semibold">How Echelon works</h1>
          <p className="mt-3 text-mute">
            What the simulation does, what we assumed, and how to tell a tested result from an open question.
          </p>
        </div>

        <Section id="rules" title="1. The rules">
          <p>
            Players start with <strong>{r.startingCredits} credits</strong> and get <strong>+{r.checkinReward}</strong>{" "}
            for checking in each day. Dues are due every <strong>{r.duesCycleDays} days</strong>, minimum{" "}
            <strong>{r.minDues} credits</strong>. Paying on time adds 1 to your streak; missing a cycle resets the
            streak and your dues total.
          </p>
          <p>
            Status score = dues paid this streak × (1 + {r.streakMultiplier} × streak). Tiers:{" "}
            {TIERS.map((t, i) => `${t} ${r.tierFloors[i]}+`).join(" · ")}. Viewing a higher-tier profile costs{" "}
            {r.unlockCostPerGap} credits per tier gap.
          </p>
          <p>
            The Lab and Explore pages can change these numbers (for example, a multiplier of 0, or halving the streak
            instead of wiping it), but they never change the defaults the Game uses.
          </p>
        </Section>

        <Section id="bots" title="2. The simulated players">
          <p>
            Every simulated player is a <strong>fixed rule</strong> written in code, plus seeded randomness. No language
            model plays, speaks as, or decides for any player. The same seed always gives exactly the same result, so
            anyone can rerun our numbers.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {fixed.map((s) => (
              <li key={strategyLabel(s)}>
                <strong>{strategyLabel(s)}</strong>: {STRATEGY_INFO[s.kind]}
              </li>
            ))}
          </ul>
          <p>
            The Game uses {RIVAL_COUNT} rivals made from these rules over {GAME_DAYS} days. These fixed rules never
            react to incentives, which is a real limit: a rule change can only move revenue by changing who quits.
          </p>
        </Section>

        <Section id="assumptions" title="3. What we assumed (the responsive bots)">
          <p>
            To ask how pressure tactics change spending, we added two bots that react. Their reactions are{" "}
            <strong>assumptions we chose</strong>, not measurements of real people:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {responsiveOnly.map((s) => (
              <li key={strategyLabel(s)}>
                <strong>{strategyLabel(s)}</strong>: {STRATEGY_INFO[s.kind]}
              </li>
            ))}
          </ul>
          <table className="w-full text-xs tabular-nums">
            <thead className="text-left">
              <tr>
                <th className="py-1 pr-3 font-normal">Assumption</th>
                <th className="py-1 pr-3 font-normal">Our value</th>
                <th className="py-1 font-normal">Tested range</th>
              </tr>
            </thead>
            <tbody>
              {SENSITIVITY_PARAMS.map((p) => (
                <tr key={p.key} className="border-t border-line/50">
                  <td className="py-1.5 pr-3">{p.label}</td>
                  <td className="py-1.5 pr-3 text-cream">{DEFAULT_RESPONSE[p.key]}</td>
                  <td className="py-1.5">
                    {p.low} to {p.high}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Because these are guesses, we run an <strong>assumption test</strong>: each value is moved to the low and
            high end, one at a time, and the tactic test is rerun. A result only counts as robust if its direction
            never changes. Changes under {(NEGLIGIBLE * 100).toFixed(1)}% count as &quot;about zero&quot; so random
            noise isn&apos;t mistaken for a flip.
          </p>
        </Section>

        <Section id="tests" title="4. The experiments">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Design sweep</strong> (Explore): 24 rule sets × several seeds, scored on fairness (Gini) and dues
              collected. The best trade-offs are the designs nothing else beats on both.
            </li>
            <li>
              <strong>Tactic test</strong>: run the responsive population with all three tactics on, each one removed,
              and none, and compare dues.
            </li>
            <li>
              <strong>Assumption test</strong>: the tactic test repeated across the assumption ranges above.
            </li>
            <li>
              <strong>Replay with tactics hidden</strong> (Game): the same seed played again with no pressure shown.
              That&apos;s a reflection for one player, not an experiment: you know the rivals the second time.
            </li>
          </ul>
        </Section>

        <Section id="prereg" title="5. Open questions vs. exploratory results">
          <p>
            Early on, we drafted five questions and their exact settings in{" "}
            <code className="text-cream">docs/PREREG.md</code>. We haven&apos;t run them yet. Each now has a{" "}
            <strong>hypothesis for future testing</strong>, written after we had seen the Lab, so they are starting points
            for a future version, not pre-registered predictions.
          </p>
          <p>
            Everything we asked later (the sweep, the tactic and assumption tests) is <strong>exploratory</strong>. It
            is useful for ideas but can&apos;t confirm a prediction, so it is shown separately and labeled on the{" "}
            <Link href="/findings" className="text-gold underline">
              Findings
            </Link>{" "}
            page.
          </p>
        </Section>

        <Section id="ai" title="6. What the AI does (and doesn't)">
          <p>
            The Pattern Guide and the Lab summary use Claude Haiku on the server. They explain a tactic or summarize
            numbers already on the page. They only receive structured values (a pattern name, a tier, a day number, run
            results), never anything you type, and the server doesn&apos;t log them. If the AI is unavailable, written
            text is shown instead. The AI never plays a member and never urges anyone to pay.
          </p>
        </Section>

        <Section id="limits" title="7. Limits">
          <ul className="list-disc space-y-1 pl-5">
            <li>Bots are simple rules. Real people are messier, and we studied none.</li>
            <li>Responsive-bot results depend on assumptions; only the robust ones are worth stating.</li>
            <li>&quot;Dues collected&quot; stands in for revenue. Echelon uses play credits, not money.</li>
            <li>Real-app examples come from the sources listed in docs/CATALOG.md.</li>
          </ul>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
