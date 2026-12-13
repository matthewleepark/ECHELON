"use client";

import { useMemo } from "react";
import { PATTERN_IDS, PATTERNS } from "@/content/patterns";
import { debrief } from "@/lib/game/debrief";
import { GAME_VARIANTS, type GameState, type GameVariant } from "@/lib/game/game";
import { TierBadge } from "../TierBadge";
import { spotScore } from "@/lib/game/spot";
import { compareRuns, runResult, type RunResult } from "@/lib/game/calm";

// End-of-game debrief. Computed in the browser; nothing about the run is sent anywhere.
export function Debrief({
  state,
  onRestart,
  onReplay,
  onReplayCalm,
  onPlaySpot,
}: {
  state: GameState;
  onRestart: () => void;
  onReplay: (variant?: GameVariant) => void;
  onReplayCalm: (calm: boolean) => void;
  onPlaySpot: () => void;
}) {
  const spot = state.spot ? spotScore(state) : null;
  const calm = state.calm === true;
  const pair = useMemo(
    () => (state.compareTo && state.compareTo.calm !== calm ? compareRuns(runResult(state), state.compareTo) : null),
    [state, calm],
  );
  const d = useMemo(() => debrief(state), [state]);
  const spent = d.spentOnDues + d.spentOnUnlocks;
  const maxScore = Math.max(d.score, ...d.comparison.map((c) => c.medianScore), 1);

  return (
    <div className="space-y-8">
      <section className="text-center">
        <p className="eyebrow">
          Debrief · 30 days · {GAME_VARIANTS[state.variant ?? "standard"].label} rules
        </p>
        <h1 className="mt-3 font-display text-5xl font-semibold">
          {calm ? "You played without any pressure." : `The club pressured you ${d.totalPressures} times.`}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-mute">
          Here is what it used on you, what it cost, and how your run compares with the simple rules the Lab
          simulates.
        </p>
      </section>

      {spot && (
        <section className="panel text-center" aria-label="Spotting score">
          <p className="eyebrow">Spot it first</p>
          <p className="mt-2 font-display text-4xl font-semibold">
            You named {spot.correct} of {spot.total} tactics before the label.
          </p>
          <p className="mt-2 text-sm text-mute">
            {spot.total - spot.answered > 0 ? `${spot.total - spot.answered} went by without a guess. ` : ""}
            {spot.total > 0 && spot.correct / spot.total >= 0.8
              ? "You can see these coming. Try the quiz for real-app examples."
              : "The tactics blend in. That's the point of them; the patterns list below shows where each one appeared."}
          </p>
        </section>
      )}

      {pair && <TacticsCompare pair={pair} />}

      {!pair && (
        <section className="panel text-center">
          <h2 className="font-display text-2xl font-semibold">
            {calm ? "Now play it with the tactics" : "How much of that was the tactics?"}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-mute">
            {calm
              ? "Replay the same rivals with every pressure tactic switched on, then compare the two runs."
              : "Replay the same rivals and rules with every pressure tactic hidden: no countdowns, warnings, nudges or leaderboard. Then compare what you spent."}
          </p>
          <button className="btn-gold mt-4" onClick={() => onReplayCalm(!calm)}>
            {calm ? "Replay with the tactics" : "Replay with the tactics hidden"}
          </button>
        </section>
      )}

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
        <h2 className="font-display text-2xl font-semibold">What you did when it happened</h2>
        <p className="mt-1 text-sm text-mute">
          For each tactic: the days it appeared, and on how many of those days you paid dues
          {d.reactions.some((r) => r.unlockedSameDay > 0) ? " or unlocked a profile" : ""}. This stayed in your
          browser.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {d.reactions
            .filter((r) => r.days > 0)
            .map((r) => {
              const acted = r.patternId === "locked_profile" ? r.unlockedSameDay : r.paidSameDay;
              const verb = r.patternId === "locked_profile" ? "unlocked a profile" : "paid dues";
              return (
                <li key={r.patternId} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="min-w-40 font-semibold">{PATTERNS[r.patternId].name}</span>
                  <span className="text-mute">
                    appeared on {r.days} day{r.days === 1 ? "" : "s"}; you {verb} the same day {acted} time
                    {acted === 1 ? "" : "s"}
                    {r.days > 0 ? ` (${Math.round((acted / r.days) * 100)}%)` : ""}.
                  </span>
                </li>
              );
            })}
        </ul>
        <p className="mt-3 text-xs text-mute">
          Paying on the same day doesn&apos;t prove the tactic caused it, since dues are due anyway. But if the numbers
          are high for countdowns and streak warnings, those are the moments the design is built around.
        </p>
      </section>

      <section className="panel">
        <h2 className="font-display text-2xl font-semibold">What if you had followed a rule?</h2>
        <p className="mt-1 text-sm text-mute">
          The same 30 days and the same rivals, replayed as if you had followed one fixed rule.
        </p>
        <table className="mt-4 w-full text-sm">
          <caption className="sr-only">Replays of your game with fixed rules</caption>
          <thead className="text-left text-xs text-mute">
            <tr>
              <th className="py-1 font-normal">Rule</th>
              <th className="py-1 font-normal">Final tier</th>
              <th className="py-1 text-right font-normal">Rank</th>
              <th className="py-1 text-right font-normal">Spent</th>
            </tr>
          </thead>
          <tbody>
            <tr className="font-semibold text-gold">
              <td className="py-1.5">You</td>
              <td className="py-1.5">
                <TierBadge tier={d.tier} />
              </td>
              <td className="py-1.5 text-right tabular-nums">#{d.rank}</td>
              <td className="py-1.5 text-right tabular-nums">{spent}</td>
            </tr>
            {d.whatIf.map((w) => (
              <tr key={w.strategy} className="border-t border-line/50">
                <td className="py-1.5">{w.strategy}</td>
                <td className="py-1.5">
                  <TierBadge tier={w.tier} />
                </td>
                <td className="py-1.5 text-right tabular-nums">#{w.rank}</td>
                <td className="py-1.5 text-right tabular-nums">{w.spent}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
            Play a new game
          </button>
          {(state.variant ?? "standard") === "standard" ? (
            <button className="btn-ghost" onClick={() => onReplay("fairer")}>
              Replay these rivals in a fairer club
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => onReplay("standard")}>
              Replay with the standard rules
            </button>
          )}
          <button className="btn-ghost" onClick={() => onReplay()}>
            Replay these same rivals
          </button>
          {!state.spot && (
            <button className="btn-ghost" onClick={onPlaySpot}>
              Play again: spot each tactic first
            </button>
          )}
          <a href="/quiz" className="btn-ghost">
            Spot the tactics in real apps
          </a>
          <a href="/lab" className="btn-ghost">
            Explore the Lab
          </a>
        </div>
      </section>
    </div>
  );
}

function TacticsCompare({ pair }: { pair: ReturnType<typeof compareRuns> }) {
  const { withTactics: w, without: o, extraSpent } = pair;
  const rows: [string, (r: RunResult) => string][] = [
    ["Spent on dues", (r) => `${r.spentOnDues} credits`],
    ["Spent unlocking profiles", (r) => `${r.spentOnUnlocks} credits`],
    ["Final status score", (r) => String(r.score)],
    ["Final tier", (r) => r.tier],
    ["Rank", (r) => `#${r.rank}`],
    ["Streaks lost", (r) => String(r.resets)],
    ["Pressure tactics shown", (r) => String(r.pressures)],
  ];
  return (
    <section className="panel" aria-label="With tactics vs. without">
      <h2 className="font-display text-2xl font-semibold">With tactics vs. without</h2>
      <p className="mt-1 text-sm text-mute">
        Same seed, same rivals, same rules. The only difference is whether the app pressured you.
      </p>
      <p className="mt-3 text-lg">
        {extraSpent > 0
          ? `With the tactics on, you spent ${extraSpent} more credits on status.`
          : extraSpent < 0
            ? `With the tactics on, you spent ${-extraSpent} fewer credits on status.`
            : "You spent exactly the same either way."}
      </p>
      <table className="mt-4 w-full text-sm tabular-nums">
        <thead className="text-left text-xs text-mute">
          <tr>
            <th className="py-1 pr-3 font-normal" />
            <th className="py-1 pr-3 font-normal">With tactics</th>
            <th className="py-1 font-normal">Without</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, f]) => (
            <tr key={label} className="border-t border-line/50">
              <td className="py-1.5 pr-3 text-mute">{label}</td>
              <td className="py-1.5 pr-3">{f(w)}</td>
              <td className="py-1.5">{f(o)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-mute">
        One player, two runs: you knew the rivals the second time, so this is a reflection, not an experiment. Nothing
        about either run leaves your browser.
      </p>
    </section>
  );
}
