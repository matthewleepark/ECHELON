"use client";

import { useMemo } from "react";
import { PATTERN_IDS, PATTERNS } from "@/content/patterns";
import { debrief } from "@/lib/game/debrief";
import type { GameState } from "@/lib/game/game";
import { TierBadge } from "../TierBadge";

// End-of-game debrief. Computed in the browser; nothing about the run is sent anywhere.
export function Debrief({ state, onRestart }: { state: GameState; onRestart: () => void }) {
  const d = useMemo(() => debrief(state), [state]);
  const spent = d.spentOnDues + d.spentOnUnlocks;
  const maxScore = Math.max(d.score, ...d.comparison.map((c) => c.medianScore), 1);

  return (
    <div className="space-y-8">
      <section className="text-center">
        <p className="eyebrow">Debrief · 30 days</p>
        <h1 className="mt-3 font-display text-5xl font-semibold">
          The club pressured you {d.totalPressures} times.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-mute">
          Here is what it used on you, what it cost, and how your run compares with the simple rules the Lab
          simulates.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-4">
        {[
          ["Final tier", <TierBadge key="t" tier={d.tier} size="lg" />],
          ["Rank", `#${d.rank} of ${d.players}`],
          ["Spent on status", `${spent} credits`],
          ["Streaks lost", String(d.resets)],
        ].map(([label, value]) => (
          <div key={label as string} className="panel text-center">
            <p className="text-xs text-mute">{label}</p>
            <div className="mt-2 font-display text-3xl font-semibold">{value}</div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2 className="font-display text-2xl font-semibold">Patterns you saw</h2>
        <p className="mt-1 text-sm text-mute">
          {d.spentOnDues} credits went to dues and {d.spentOnUnlocks} to unlocking profiles. You ended with{" "}
          {d.credits} credits.
        </p>
        <ul className="mt-4 divide-y divide-line">
          {PATTERN_IDS.map((id) => (
            <li key={id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
              <span className="w-10 text-right font-display text-2xl font-semibold tabular-nums">
                {d.patternCounts[id]}
              </span>
              <span className="min-w-40 font-semibold">{PATTERNS[id].name}</span>
              <span className="flex-1 text-sm text-mute">{PATTERNS[id].whyItWorks}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2 className="font-display text-2xl font-semibold">You vs. the Lab&apos;s rules</h2>
        <p className="mt-1 text-sm text-mute">
          Median final status score for 10 simulated players per rule, same 30 days and rules. Your run ended closest
          to <span className="text-cream">{d.closestStrategy}</span>.
        </p>
        <table className="mt-4 w-full text-sm">
          <caption className="sr-only">Final status score by strategy</caption>
          <thead className="text-left text-xs text-mute">
            <tr>
              <th className="py-1 font-normal">Rule</th>
              <th className="py-1 font-normal">Final score</th>
              <th className="py-1 text-right font-normal">Spent</th>
            </tr>
          </thead>
          <tbody>
            {[{ strategy: "You", description: "Your choices", medianScore: d.score, spent }, ...d.comparison].map(
              (c) => (
                <tr key={c.strategy} className={c.strategy === "You" ? "font-semibold text-gold" : ""}>
                  <td className="py-1.5 pr-3">
                    {c.strategy}
                    <span className="block text-xs font-normal text-mute">{c.description}</span>
                  </td>
                  <td className="w-1/2 py-1.5 pr-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-2 rounded-r ${c.strategy === "You" ? "bg-gold" : "bg-[#338ced]"}`}
                        style={{ width: `${(c.medianScore / maxScore) * 100}%`, minWidth: 2 }}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">{Math.round(c.medianScore)}</span>
                    </div>
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{Math.round(c.spent)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </section>

      <section className="text-center">
        <p className="mx-auto max-w-xl text-sm text-mute">
          Every one of these tactics appears in real apps. Look for the countdowns, streak warnings, and &quot;almost
          there&quot; nudges, and ask who set the deadline.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="btn-gold" onClick={onRestart}>
            Play again
          </button>
          <a href="/lab" className="btn-ghost">
            Explore the Lab
          </a>
        </div>
      </section>
    </div>
  );
}
