import type { Metadata } from "next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import type { Exploratory } from "@/lib/sim/exploratory";

export const metadata: Metadata = { title: "Findings · Echelon" };

type Spread = { mean: number | null; min: number | null; max: number | null };
// Shape written by scripts/run-prereg.ts (numbers rounded; NaN becomes null).
type Results = {
  generatedAt: string;
  settings: { players: number; days: number; seeds: number[] };
  q1_concentration: { giniDay90: Spread; top10ShareDay90: Spread };
  q2_streaks: Record<string, { medianLostStreakCycles: Spread; survivalAtDay30: Spread; survivalAtEnd: Spread }>;
  q3_multiplier: Record<string, { gini: Spread; top10Share: Spread }>;
  q4_pay_more_vs_reliably: Record<
    string,
    { medianDayReachedSovereign: Spread; shareReachedSovereign: Spread; timesLostSovereign: Spread }
  >;
  q5_cost_of_a_reset: { tier: string; resets: Spread; averageScoreLost: Spread }[];
};

function loadResults(): Results | null {
  const file = join(process.cwd(), "docs", "results", "prereg.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Results;
  } catch {
    return null;
  }
}

function loadExploratory(): Exploratory | null {
  const file = join(process.cwd(), "docs", "results", "exploratory.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Exploratory;
  } catch {
    return null;
  }
}

const signed = (x: number) => `${x > 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;

function verdictText(v: Exploratory["verdicts"][number]): string {
  const effect =
    v.direction === 0
      ? `has about no effect on dues (${signed(v.change)} when removed)`
      : v.direction < 0
        ? `raises dues: removing ${v.id === "none" ? "them" : "it"} changes dues by ${signed(v.change)}`
        : `lowers dues in this model: removing it changes dues by ${signed(v.change)}`;
  return v.robust
    ? `${effect}. This held under every assumption we tested.`
    : `${effect}. Not robust: this changes when ${v.changesWhen.join("; ")}.`;
}

function ExploratorySection({ e }: { e: Exploratory }) {
  const d = (x: { label: string; gini: number; duesPerPlayerDay: number }) =>
    `${x.label}: Gini ${x.gini.toFixed(2)}, ${x.duesPerPlayerDay.toFixed(2)} dues per player per day`;
  return (
    <section className="mt-12" aria-labelledby="exploratory">
      <p className="eyebrow">Exploratory</p>
      <h2 id="exploratory" className="mt-2 font-display text-4xl font-semibold">
        Things we found while building
      </h2>
      <p className="panel mt-4 border-gold/40 text-sm">
        <strong className="text-gold">Read these differently.</strong> We asked these questions after seeing the Lab,
        so they can&apos;t confirm or refute a prediction. They come from {e.settings.players.toLocaleString()}{" "}
        simulated players over {e.settings.days} days, seeds {e.settings.seeds[0]}–{e.settings.seeds.at(-1)}, written by{" "}
        <code className="text-cream">npm run exploratory</code>. The bots are simple rules, not people.
      </p>

      <div className="panel mt-4">
        <h3 className="font-display text-2xl font-semibold">A fairer club doesn&apos;t have to earn less</h3>
        <p className="mt-1 text-sm text-mute">
          We ran {e.sweep.designs} club designs (6 streak multipliers × 4 ways of handling a missed cycle) and compared
          fairness (Gini, lower is more equal) with dues collected.
        </p>
        <ul className="mt-3 space-y-1 text-sm">
          <li>Game rules: {d(e.sweep.gameRules).split(": ").slice(1).join(": ")}</li>
          {e.sweep.fairestAsRich && <li>Fairest design that earns at least as much: {d(e.sweep.fairestAsRich)}</li>}
          <li>Best trade-offs (nothing beats them on both): {e.sweep.front.join("; ")}</li>
        </ul>
        <p className="mt-3 text-xs text-mute">
          Caveat: these bots follow fixed rules and don&apos;t respond to incentives, so dues only change through
          players who quit and through the dues cap. Try it on the{" "}
          <Link href="/explore" className="text-gold underline">
            Explore
          </Link>{" "}
          page.
        </p>
      </div>

      <div className="panel mt-4">
        <h3 className="font-display text-2xl font-semibold">Which tactics matter, and can we trust that?</h3>
        <p className="mt-1 text-sm text-mute">
          With a population that includes a &quot;nudgeable&quot; bot (its reactions are assumptions we chose), we
          removed each pressure tactic and measured dues, then repeated that with each assumption set lower and
          higher.
        </p>
        <ul className="mt-3 space-y-2 text-sm">
          {e.verdicts.map((v) => (
            <li key={v.id}>
              <strong className={v.robust ? "text-cream" : "text-mute"}>{v.label}</strong>{" "}
              <span className="text-mute">{verdictText(v)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-mute">
          What we&apos;d say out loud: in this model the &quot;almost there&quot; nudge is what earns the club extra
          dues, and the other effects are too small or too dependent on our guesses to claim.
        </p>
      </div>
    </section>
  );
}

const n = (s: Spread, digits = 2) =>
  s.mean === null ? "n/a" : `${s.mean.toFixed(digits)} (${s.min?.toFixed(digits)}–${s.max?.toFixed(digits)})`;
const p = (s: Spread) =>
  s.mean === null ? "n/a" : `${Math.round(s.mean * 100)}% (${Math.round((s.min ?? 0) * 100)}–${Math.round((s.max ?? 0) * 100)}%)`;

const QUESTIONS = [
  {
    id: "Q1",
    title: "Does status concentrate?",
    measure: "Gini coefficient of status score at day 90, and the share held by the top 10%.",
    hypothesis:
      "Status will be highly concentrated. Because one missed cycle wipes a player's whole score, the few strategies that never miss should end up holding most of the status, with the top 10% holding far more than a tenth of it.",
  },
  {
    id: "Q2",
    title: "How fast do streaks die?",
    measure: "Median lost-streak length for forgetful(0.1) and forgetful(0.25), and streak survival.",
    hypothesis:
      "Streaks will die quickly, and the risk compounds. Most forgetful players should lose at least one streak by day 30 and almost none should keep their first streak to day 90, with the 25% group losing streaks much sooner than the 10% group.",
  },
  {
    id: "Q3",
    title: "Does the 0.25 multiplier run away?",
    measure: "Gini and top-10% share with the multiplier at 0, 0.1, 0.25, and 0.5.",
    hypothesis:
      "Inequality will rise as the multiplier rises. Because the multiplier rewards players who already have long streaks, each step up should widen the gap between reliable and unreliable players, and the jump from 0.25 to 0.5 should be the largest.",
  },
  {
    id: "Q4",
    title: "Does paying more beat paying reliably?",
    measure: "Days to Sovereign for maxPayer vs. minimumPayer, and how often each loses it.",
    hypothesis:
      "Paying more will reach Sovereign sooner, but reliability matters more. Max payers should get there first, yet since neither group ever misses a cycle, neither should lose Sovereign once they have it. Never missing, not spending more, is what keeps status.",
  },
  {
    id: "Q5",
    title: "What does one reset cost?",
    measure: "Average status score lost per reset, by tier at the time of the reset.",
    hypothesis:
      "A reset will cost more the higher a player has climbed. A Sovereign should lose hundreds of points in one miss while a Commoner loses very little, so the rules punish a miss hardest for the most committed players. That is the loss-aversion pressure real streak apps rely on.",
  },
];

function Result({ id, r }: { id: string; r: Results }) {
  const rows: [string, string][] =
    id === "Q1"
      ? [
          ["Gini at day 90", n(r.q1_concentration.giniDay90)],
          ["Top 10% share at day 90", p(r.q1_concentration.top10ShareDay90)],
        ]
      : id === "Q2"
        ? Object.entries(r.q2_streaks).flatMap(([k, v]): [string, string][] => [
            [`${k}: median lost streak (cycles)`, n(v.medianLostStreakCycles, 1)],
            [`${k}: never lost a streak by day 30`, p(v.survivalAtDay30)],
            [`${k}: never lost a streak by the end`, p(v.survivalAtEnd)],
          ])
        : id === "Q3"
          ? Object.entries(r.q3_multiplier).map(([m, v]): [string, string] => [
              `Multiplier ${m}`,
              `Gini ${n(v.gini)} · top 10% ${p(v.top10Share)}`,
            ])
          : id === "Q4"
            ? Object.entries(r.q4_pay_more_vs_reliably).flatMap(([k, v]): [string, string][] => [
                [`${k}: median day reaching Sovereign`, n(v.medianDayReachedSovereign, 1)],
                [`${k}: share that reached it`, p(v.shareReachedSovereign)],
                [`${k}: times lost Sovereign`, n(v.timesLostSovereign, 1)],
              ])
            : r.q5_cost_of_a_reset.map((t): [string, string] => [
                t.tier,
                `${n(t.averageScoreLost, 0)} points lost on average, over ${n(t.resets, 0)} resets per run`,
              ]);
  return (
    <dl className="mt-3 divide-y divide-line text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-wrap justify-between gap-2 py-1.5">
          <dt className="text-mute">{k}</dt>
          <dd className="tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function FindingsPage() {
  const results = loadResults();
  const exploratory = loadExploratory();
  return (
    <div className="mx-auto max-w-4xl px-4">
      <SiteHeader />
      <main className="pt-8">
        <p className="eyebrow">Findings</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Open questions for future testing</h1>
        <p className="mt-3 text-mute">
          We drafted these five questions and their exact settings early on (see{" "}
          <code className="text-cream">docs/PREREG.md</code>). They haven&apos;t been run yet. Each one has a
          hypothesis: what we think a full run would show, based on how the rules are built. They&apos;re starting
          points for a future version of Echelon, not results.
        </p>

        {results ? (
          <p className="panel mt-6 text-sm text-mute">
            Results from {results.settings.players.toLocaleString()} simulated players over {results.settings.days} days,
            seeds {results.settings.seeds[0]}–{results.settings.seeds.at(-1)}. Each value is the mean across seeds, with
            the lowest and highest seed in brackets.
          </p>
        ) : (
          <p className="panel mt-6 text-sm text-mute">
            Not run yet. A future run (<code className="text-cream">npm run prereg</code>) would test each hypothesis
            below, and its results would appear here. Meanwhile, try the rules yourself in the{" "}
            <Link href="/lab" className="text-gold underline">
              Lab
            </Link>
            .
          </p>
        )}

        <ol className="mt-6 space-y-4">
          {QUESTIONS.map((q) => (
            <li key={q.id} className="panel">
              <p className="eyebrow">{q.id}</p>
              <h2 className="mt-1 font-display text-3xl font-semibold">{q.title}</h2>
              <p className="mt-1 text-sm text-mute">{q.measure}</p>
              <p className="mt-3 text-sm">
                <span className="text-gold">Hypothesis (for future testing):</span> {q.hypothesis}
              </p>
              {results && <Result id={q.id} r={results} />}
            </li>
          ))}
        </ol>

        {exploratory && <ExploratorySection e={exploratory} />}
      </main>
      <SiteFooter />
    </div>
  );
}
