import Link from "next/link";
import { PATTERN_IDS, PATTERNS } from "@/content/patterns";
import { TIERS } from "@/lib/economy/tiers";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { TierBadge } from "@/components/TierBadge";

export default function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-4">
      <SiteHeader />
      <main>
        <section className="py-16 text-center sm:py-24">
          <p className="eyebrow">A status app, taken apart</p>
          <h1 className="mt-4 font-display text-6xl font-semibold leading-[0.95] sm:text-8xl">
            Status is earned.
            <br />
            <span className="text-gold">Then it is sold back to you.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            Echelon is a status club where play credits buy streaks, tiers, and peeks at the people above you. We built
            it to show how that kind of app pressures people, in two ways: a game that names every tactic the moment it
            hits you, and a lab that runs the rules on thousands of simulated players.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/game" className="btn-gold px-8 py-3 text-base">
              Play the Game
            </Link>
            <Link href="/lab" className="btn-ghost px-8 py-3 text-base">
              Open the Lab
            </Link>
          </div>
          <nav aria-label="Start here" className="mt-8 text-sm text-mute">
            <p className="font-semibold text-cream">New here? Start with these three:</p>
            <ol className="mt-3 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-6">
              {[
                { href: "/game", label: "Play the Game", note: "about 10-15 minutes" },
                { href: "/quiz", label: "Take the Quiz", note: "spot tactics in real apps" },
                { href: "/lab", label: "Open the Lab", note: "see what the rules do" },
              ].map((step, i) => (
                <li key={step.href} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold/60 text-xs text-gold"
                  >
                    {i + 1}
                  </span>
                  <span>
                    <Link href={step.href} className="text-gold underline">
                      {step.label}
                    </Link>{" "}
                    <span className="text-mute">({step.note})</span>
                  </span>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mt-14 flex flex-wrap justify-center gap-2" aria-label="The five tiers">
            {TIERS.map((t) => (
              <TierBadge key={t} tier={t} />
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="panel">
            <p className="eyebrow">The Game</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">30 days, fully labeled</h2>
            <p className="mt-2 text-sm text-mute">
              Pay dues, keep a streak, climb the leaderboard against 25 rule-based rivals. Each pressure comes with a
              label, and an AI Pattern Guide explains why it works.
            </p>
          </div>
          <div className="panel">
            <p className="eyebrow">The Lab</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">The rules, as math</h2>
            <p className="mt-2 text-sm text-mute">
              Simulate a thousand players and watch who ends up on top. Turn off the streak multiplier and see what
              changes.
            </p>
          </div>
          <div className="panel">
            <p className="eyebrow">Findings</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">Found while building</h2>
            <p className="mt-2 text-sm text-mute">
              What our simulations turned up, clearly labeled exploratory, plus five open questions for the next
              version of Echelon.
            </p>
            <Link href="/findings" className="mt-3 inline-block text-sm text-gold underline">
              Read the findings
            </Link>
          </div>
        </section>

        <section className="mt-16">
          <h2 className="text-center font-display text-4xl font-semibold">Seven tactics you&apos;ll learn to spot</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {PATTERN_IDS.map((id) => (
              <li key={id} className="rounded-xl border border-line p-4">
                <p className="font-semibold text-gold">{PATTERNS[id].name}</p>
                <p className="mt-1 text-sm text-mute">{PATTERNS[id].whatItDoes}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center">
            <Link href="/quiz" className="btn-ghost">
              Test yourself on real apps
            </Link>
          </p>
        </section>

        <section className="mx-auto mt-16 max-w-2xl text-center text-sm text-mute">
          <p>
            No sign-up, no tracking. Your game stays in your browser. The only thing ever sent to a server is the name
            of a tactic and your tier when you ask the Pattern Guide a question.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
