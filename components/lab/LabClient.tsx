"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEFAULT_RULES, withRules, type Rules } from "@/lib/economy/rules";
import { TIERS } from "@/lib/economy/tiers";
import type { SimSummary } from "@/lib/sim/metrics";
import type { Band } from "@/lib/sim/many";
import { DEFAULT_MIX, RESPONSIVE_MIX } from "@/lib/sim/runner";
import { toCsv } from "@/lib/sim/csv";
import { compareFinal, diffParams } from "@/lib/sim/compare";
import { useSimWorker } from "./useSimWorker";
import { STRATEGY_INFO, strategyLabel } from "@/lib/sim/strategies";

// Palettes validated with the dataviz validator against the panel surface #1d1714 (dark):
// strategies use the 8-hue categorical order; tiers use a 5-step ordinal blue ramp.
const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
const TIER_RAMP = ["#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7"];
// pop 0 = the pre-registered fixed mix; pop 1 adds two strategies that respond to the rules.
const strategiesFor = (pop: number) => (pop === 1 ? RESPONSIVE_MIX : DEFAULT_MIX).map(strategyLabel);
// The survival chart has at most 8 hues. With 10 responsive strategies, the two that never miss
// (they sit on the 100% line) are left out of the chart; they stay in the table.
const NEVER_MISS = ["minimumPayer", "maxPayer"];
const chartStrategies = (pop: number) =>
  pop === 1 ? strategiesFor(1).filter((s) => !NEVER_MISS.includes(s)) : strategiesFor(0);
const colorIn = (list: string[], name: string) => SERIES[list.indexOf(name)] ?? "#a89a87";

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const AXIS = { stroke: "#3a2f27", tick: { fill: "#a89a87", fontSize: 12 } };
const GRID = <CartesianGrid stroke="#3a2f27" strokeDasharray="2 4" vertical={false} />;
const TOOLTIP = {
  contentStyle: { background: "#16110f", border: "1px solid #3a2f27", borderRadius: 12, color: "#f3ead9" },
  labelStyle: { color: "#a89a87" },
  cursor: { stroke: "#a89a87", strokeWidth: 1 },
};
const pct = (x: number) => `${Math.round(x * 100)}%`;

type Params = {
  multiplier: number;
  cycleDays: number;
  minDues: number;
  players: number;
  days: number;
  seed: number;
  seeds: number; // how many seeds to run (seed, seed+1, ...); bands show the spread
  // "Fairer club" switches (numbers so they fit in the URL): halve 1 = halve instead of wipe,
  // freezes = streak freezes per player, cap 0 = no dues cap.
  halve: number;
  freezes: number;
  cap: number;
  pop: number; // 0 = fixed strategies (pre-registered), 1 = responsive population
};

// Short URL keys, so a run can be shared: /lab?mult=0&seed=3
const URL_KEYS: Record<keyof Params, string> = {
  multiplier: "mult",
  cycleDays: "cycle",
  minDues: "min",
  players: "players",
  days: "days",
  seed: "seed",
  seeds: "seeds",
  halve: "halve",
  freezes: "freezes",
  cap: "cap",
  pop: "pop",
};

const LIMITS: Record<keyof Params, [number, number]> = {
  multiplier: [0, 1],
  cycleDays: [1, 14],
  minDues: [1, 100],
  players: [70, 3000],
  days: [10, 365],
  seed: [0, 4294967295],
  seeds: [1, 10],
  halve: [0, 1],
  freezes: [0, 10],
  cap: [0, 1000],
  pop: [0, 1],
};

function paramsFromUrl(): Params {
  const q = new URLSearchParams(window.location.search);
  const p = { ...DEFAULTS };
  for (const k of Object.keys(URL_KEYS) as (keyof Params)[]) {
    const raw = q.get(URL_KEYS[k]);
    if (raw === null || raw.trim() === "") continue;
    const v = Number(raw);
    const [min, max] = LIMITS[k];
    if (Number.isFinite(v)) p[k] = Math.min(max, Math.max(min, v));
  }
  return p;
}

function writeUrl(p: Params) {
  try {
    const url = new URL(window.location.href);
    for (const k of Object.keys(URL_KEYS) as (keyof Params)[]) {
      if (p[k] === DEFAULTS[k]) url.searchParams.delete(URL_KEYS[k]);
      else url.searchParams.set(URL_KEYS[k], String(p[k]));
    }
    window.history.replaceState(null, "", url);
  } catch {
    // Not important if it fails.
  }
}

const DEFAULTS: Params = {
  multiplier: DEFAULT_RULES.streakMultiplier,
  cycleDays: DEFAULT_RULES.duesCycleDays,
  minDues: DEFAULT_RULES.minDues,
  players: 1000,
  days: 90,
  seed: 1,
  seeds: 1,
  halve: 0,
  freezes: 0,
  cap: 0,
  pop: 0,
};

const FAIRER: Partial<Params> = { halve: 1, freezes: 1, cap: 60 };

function rulesFor(p: Params): Rules {
  return withRules({
    streakMultiplier: p.multiplier,
    duesCycleDays: p.cycleDays,
    minDues: p.minDues,
    resetMode: p.halve ? "halve" : "wipe",
    streakFreezes: Math.floor(p.freezes),
    maxDues: p.cap > 0 ? Math.max(p.cap, p.minDues) : null,
  });
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  hint?: string;
}) {
  const id = label.replace(/\W+/g, "-").toLowerCase();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-mute">
        {label}
      </label>
      <input
        id={id}
        type="number"
        className="field tabular-nums"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
      />
      {hint && <p className="mt-1 text-[0.7rem] text-mute">{hint}</p>}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  table,
  legend,
  children,
}: {
  title: string;
  subtitle: string;
  table: React.ReactNode;
  legend?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="panel">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-mute">{subtitle}</p>
      <div className="mt-4 h-72">{children}</div>
      {legend}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-gold">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-auto">{table}</div>
      </details>
    </section>
  );
}

const PARAM_LABEL: Record<keyof Params, string> = {
  multiplier: "Streak multiplier",
  cycleDays: "Days per dues cycle",
  minDues: "Minimum dues",
  players: "Players",
  days: "Days",
  seed: "Seed",
  seeds: "Seeds",
  halve: "Halve instead of wipe",
  freezes: "Streak freezes",
  cap: "Dues cap",
  pop: "Responsive population",
};

function Compare({
  a,
  b,
}: {
  a: { params: Params; band: Band[]; final: SimSummary["final"] };
  b: { params: Params; band: Band[]; final: SimSummary["final"] };
}) {
  const diffs = diffParams(a.params, b.params);
  const rows = compareFinal(a.final, b.final, a.params, b.params);
  const days = Math.max(a.band.length, b.band.length);
  const lines = Array.from({ length: days }, (_, i) => ({ day: i + 1, A: a.band[i]?.gini, B: b.band[i]?.gini }));
  const fmt = (id: string, v: number) =>
    id === "top10" ? pct(v) : id === "gini" ? v.toFixed(3) : id === "sovereigns" ? String(v) : v.toFixed(2);
  return (
    <section className="panel" aria-label="Compare run A with this run">
      <h2 className="font-display text-2xl font-semibold">Run A vs. this run (B)</h2>
      <p className="mt-1 text-sm text-mute">
        {diffs.length === 0
          ? "Same settings as A. Change something and press Run to compare."
          : "What changed: " +
            diffs.map((d) => `${PARAM_LABEL[d.key]} ${d.a} → ${d.b}`).join(", ") +
            (diffs.some((d) => d.key === "seed" || d.key === "seeds")
              ? ". The seed changed too, so part of the difference is chance."
              : ".")}
      </p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="h-56">
          <ResponsiveContainer>
            <LineChart data={lines} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
              {GRID}
              <XAxis dataKey="day" {...AXIS} />
              <YAxis domain={[0, 1]} {...AXIS} />
              <Tooltip {...TOOLTIP} formatter={(v) => Number(v).toFixed(3)} labelFormatter={(d) => `Day ${d}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line dataKey="A" name="Gini, run A" stroke={SERIES[0]} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
              <Line dataKey="B" name="Gini, this run" stroke={SERIES[1]} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <table className="w-full self-start text-xs tabular-nums">
          <thead className="text-left text-mute">
            <tr>
              <th className="py-1 pr-3 font-normal">Metric</th>
              <th className="py-1 pr-3 font-normal">A</th>
              <th className="py-1 pr-3 font-normal">B</th>
              <th className="py-1 font-normal">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const fairer = r.better && r.delta !== 0 ? (r.better === "lower") === r.delta < 0 : null;
              return (
                <tr key={r.id} className="border-t border-line/50">
                  <td className="py-1.5 pr-3">{r.label}</td>
                  <td className="py-1.5 pr-3">{fmt(r.id, r.a)}</td>
                  <td className="py-1.5 pr-3">{fmt(r.id, r.b)}</td>
                  <td className="py-1.5">
                    {r.delta > 0 ? "+" : ""}
                    {r.id === "top10" ? `${(r.delta * 100).toFixed(1)} pts` : fmt(r.id, r.delta)}
                    {fairer !== null && <span className="text-mute"> ({fairer ? "fairer" : "less fair"})</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[0.7rem] text-mute">
        &quot;Fairer&quot; only marks Gini and top-10% share. A streak counts as cut whether it is wiped or halved, so
        gentler rules can show more cuts.
      </p>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-xs tabular-nums">
      <thead className="text-left text-mute">
        <tr>
          {head.map((h) => (
            <th key={h} className="py-1 pr-3 font-normal">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-line/50">
            {r.map((c, j) => (
              <td key={j} className="py-1 pr-3">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Every 5th day (plus the last) keeps tables short.
function sampleDays<T>(rows: T[]): T[] {
  return rows.filter((_, i) => i % 5 === 4 || i === rows.length - 1 || i === 0);
}

export function LabClient() {
  const [params, setParams] = useState<Params>(DEFAULTS);
  const [ran, setRan] = useState<{ params: Params; summary: SimSummary; band: Band[]; ms: number } | null>(null);
  const sim = useSimWorker();
  const latest = useRef(0);
  const [running, setRunning] = useState(false);
  const [explanation, setExplanation] = useState<{ text: string; source: "ai" | "fallback" } | "loading" | null>(null);
  const [copied, setCopied] = useState(false);
  type Pinned = { params: Params; band: Band[]; final: SimSummary["final"] };
  const [pinned, setPinned] = useState<Pinned | null>(null);

  function run(p: Params = params) {
    setRunning(true);
    setExplanation(null);
    writeUrl(p);
    const ticket = ++latest.current;
    const t0 = performance.now();
    const seeds = Array.from({ length: Math.round(p.seeds) }, (_, i) => (p.seed + i) >>> 0);
    sim
      .many({ rules: rulesFor(p), players: p.players, days: p.days, seeds, population: p.pop === 1 ? "responsive" : "fixed" })
      .then((r) => {
        if (ticket !== latest.current) return; // a newer run started
        setRan({ params: p, summary: r.summary, band: r.band, ms: Math.round(performance.now() - t0) });
      })
      .finally(() => {
        if (ticket === latest.current) setRunning(false);
      });
  }

  function downloadCsv() {
    if (!ran) return;
    const s = ran.summary;
    const rows = ran.band.map((b, i) => [
      b.day,
      b.gini.toFixed(4),
      b.top10.toFixed(4),
      ...TIERS.map((_, j) => s.tiers[i]?.[j] ?? 0),
    ]);
    download(`echelon-lab-seed${ran.params.seed}.csv`, toCsv(["day", "gini", "top10_share", ...TIERS], rows));
  }

  useEffect(() => {
    const p = paramsFromUrl();
    setParams(p);
    run(p);
  }, []);

  async function explain() {
    if (!ran) return;
    const s = ran.summary;
    const r = rulesFor(ran.params);
    // Only computed numbers and fixed strategy names are sent.
    const body = {
      rules: {
        multiplier: r.streakMultiplier,
        cycleDays: r.duesCycleDays,
        minDues: r.minDues,
        resetMode: r.resetMode,
        streakFreezes: r.streakFreezes,
        maxDues: r.maxDues,
      },
      players: ran.params.players,
      days: ran.params.days,
      gini: Math.min(1, Math.max(0, s.final.gini)),
      top10: s.final.top10,
      sovereigns: s.final.tiers[4],
      resets: s.final.resets,
      sovereignDay: Object.fromEntries(strategiesFor(ran.params.pop).map((name) => [name, s.sovereign[name]?.median ?? null])),
    };
    setExplanation("loading");
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { text?: string; source?: string };
      setExplanation(
        data.text
          ? { text: data.text, source: data.source === "ai" ? "ai" : "fallback" }
          : { text: "The summary isn't available right now. The charts below show the same numbers.", source: "fallback" },
      );
    } catch {
      setExplanation({ text: "The summary isn't available right now. The charts below show the same numbers.", source: "fallback" });
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const set = (k: keyof Params) => (v: number) => setParams((p) => ({ ...p, [k]: v }));

  const data = useMemo(() => {
    if (!ran) return null;
    const s = ran.summary;
    // With several seeds, lines are the mean across seeds and the bands are min to max.
    const inequality = ran.band.map((b) => ({
      ...b,
      giniRange: [b.giniMin, b.giniMax] as [number, number],
      top10Range: [b.top10Min, b.top10Max] as [number, number],
    }));
    const tiers = s.tiers.map((counts, i) => ({
      day: i + 1,
      ...Object.fromEntries(TIERS.map((t, j) => [t, counts[j]])),
    }));
    const STRATEGIES = strategiesFor(ran.params.pop);
    const survival = s.gini.map((_, i) => ({
      day: i + 1,
      ...Object.fromEntries(STRATEGIES.map((name) => [name, s.survival[name]?.[i] ?? 0])),
    }));
    const sovereign = STRATEGIES.map((name) => ({
      strategy: name,
      median: s.sovereign[name]?.median ?? null,
      reached: s.sovereign[name] ? s.sovereign[name].reached / s.sovereign[name].total : 0,
      lost: s.sovereign[name]?.lostSovereign ?? 0,
    }));
    const lost = s.lostByTier.map((r) => ({ tier: r.tier, averageLost: Math.round(r.averageLost), resets: r.resets }));
    return { inequality, tiers, survival, sovereign, lost };
  }, [ran]);

  const changed = ran && JSON.stringify(ran.params) !== JSON.stringify(params);

  return (
    <div className="space-y-6">
      <section className="panel">
        <h2 className="eyebrow">Rules and settings</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <NumberField
            label="Streak multiplier"
            value={params.multiplier}
            onChange={set("multiplier")}
            min={0}
            max={1}
            step={0.05}
            hint="Game default 0.25"
          />
          <NumberField label="Cycle length (days)" value={params.cycleDays} onChange={set("cycleDays")} min={1} max={14} step={1} />
          <NumberField label="Minimum dues" value={params.minDues} onChange={set("minDues")} min={1} max={100} step={1} />
          <NumberField label="Players" value={params.players} onChange={set("players")} min={70} max={3000} step={10} />
          <NumberField label="Days" value={params.days} onChange={set("days")} min={10} max={365} step={10} />
          <NumberField label="Seed" value={params.seed} onChange={set("seed")} min={0} max={4294967295} step={1} />
        </div>
        <div className="mt-4 max-w-xs">
          <NumberField
            label="Seeds to average"
            value={params.seeds}
            onChange={set("seeds")}
            min={1}
            max={10}
            step={1}
            hint="More than 1 shows how much results vary by luck"
          />
        </div>
        <h3 className="eyebrow mt-6">Fairer club (try a less punishing design)</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="reset-mode" className="mb-1 block text-xs text-mute">
              A missed cycle…
            </label>
            <select
              id="reset-mode"
              className="field"
              value={params.halve}
              onChange={(e) => set("halve")(Number(e.target.value))}
            >
              <option value={0}>wipes the streak (game default)</option>
              <option value={1}>halves the streak</option>
            </select>
          </div>
          <NumberField
            label="Streak freezes per player"
            value={params.freezes}
            onChange={set("freezes")}
            min={0}
            max={10}
            step={1}
            hint="Missed cycles forgiven, like a streak freeze"
          />
          <NumberField
            label="Dues cap (0 = none)"
            value={params.cap}
            onChange={set("cap")}
            min={0}
            max={1000}
            step={10}
            hint="Largest payment allowed per cycle"
          />
        </div>
        <div className="mt-4 max-w-md">
          <label htmlFor="population" className="mb-1 block text-xs text-mute">
            Population
          </label>
          <select id="population" className="field" value={params.pop} onChange={(e) => set("pop")(Number(e.target.value))}>
            <option value={0}>Fixed strategies (pre-registered)</option>
            <option value={1}>Responsive: adds a climber and a nudgeable player (exploratory)</option>
          </select>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn-gold" onClick={() => run()} disabled={running}>
            {running ? "Running…" : "Run simulation"}
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              const p = { ...params, multiplier: params.multiplier === 0 ? 0.25 : 0 };
              setParams(p);
              run(p);
            }}
            disabled={running}
          >
            {params.multiplier === 0 ? "Restore multiplier to 0.25" : "Try with no multiplier"}
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              const p = { ...params, ...FAIRER };
              setParams(p);
              run(p);
            }}
            disabled={running}
          >
            Try a fairer club
          </button>
          <button className="text-xs text-mute underline hover:text-cream" onClick={() => setParams(DEFAULTS)}>
            Reset to defaults
          </button>
          <button className="text-xs text-mute underline hover:text-cream" onClick={copyLink}>
            {copied ? "Link copied" : "Copy link to this run"}
          </button>
          {ran && (
            <button
              className="text-xs text-mute underline hover:text-cream"
              onClick={() => setPinned(pinned ? null : { params: ran.params, band: ran.band, final: ran.summary.final })}
            >
              {pinned ? "Unpin run A" : "Pin this run as A (to compare)"}
            </button>
          )}
          {ran && (
            <button className="text-xs text-mute underline hover:text-cream" onClick={downloadCsv}>
              Download data (CSV)
            </button>
          )}
          {changed && <span className="text-xs text-gold">Settings changed: press Run to update the charts.</span>}
        </div>
        <p className="mt-3 text-xs text-mute">
          {params.pop === 1
            ? "Population: the fixed mix plus a climber (pays just enough for the next tier) and a nudgeable player (responds to the countdown, streak warning and almost-there nudges). Their responses are modeled assumptions, not measured behavior. Exploratory, not pre-registered."
            : "Population: an equal mix of 7 rule-based strategies (forgetful is split between p = 0.1 and p = 0.25). Fixed bots don't respond to incentives, so dues only move through quitters and the cap."}{" "}
          Every simulated player checks in daily. Same seed, same result. Runs entirely in your browser.
        </p>
      </section>

      {ran && data && (
        <>
          <section className="grid gap-4 sm:grid-cols-4" aria-label="Headline results">
            {[
              ["Gini at end", ran.summary.final.gini.toFixed(2), "0 = equal, 1 = one player has all status"],
              ["Top 10% hold", pct(ran.summary.final.top10), "of all status at the end"],
              ["Sovereigns at end", String(ran.summary.final.tiers[4]), `of ${ran.params.players} players`],
              ["Streaks lost", String(ran.summary.final.resets), `over ${ran.params.days} days`],
            ].map(([label, value, note]) => (
              <div key={label} className="panel text-center">
                <p className="text-xs text-mute">{label}</p>
                <p className="mt-1 font-display text-4xl font-semibold tabular-nums">{value}</p>
                <p className="mt-1 text-[0.7rem] text-mute">{note}</p>
              </div>
            ))}
          </section>
          {pinned && <Compare a={pinned} b={{ params: ran.params, band: ran.band, final: ran.summary.final }} />}
          <section className="panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="eyebrow">In plain words</h2>
              {explanation !== "loading" && (
                <button className="btn-ghost" onClick={explain}>
                  {explanation ? "Explain again" : "Explain this run"}
                </button>
              )}
            </div>
            {explanation === "loading" && <p className="mt-3 text-sm text-mute">Writing a summary…</p>}
            {explanation && explanation !== "loading" && (
              <>
                <p className="mt-3">{explanation.text}</p>
                <p className="mt-2 text-[0.7rem] text-mute">
                  {explanation.source === "ai"
                    ? "Written by Claude Haiku from the numbers on this page only."
                    : "Written from the numbers on this page (the AI summary is unavailable right now)."}
                </p>
              </>
            )}
          </section>
          <p className="text-right text-[0.7rem] text-mute">
            Ran {ran.params.players} players × {ran.params.days} days in {ran.ms} ms (multiplier {ran.params.multiplier},
            seed {ran.params.seed}).
          </p>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard
              title="Does status concentrate?"
              subtitle={
                ran.params.seeds > 1
                  ? `Mean over ${ran.params.seeds} seeds; the shaded band is the lowest to highest seed. On the last day, Gini ranges ${ran.band.at(-1)!.giniMin.toFixed(3)}–${ran.band.at(-1)!.giniMax.toFixed(3)} across seeds${
                      ran.band.at(-1)!.giniMax - ran.band.at(-1)!.giniMin < 0.01 ? ", so narrow the band is hard to see: luck barely matters at this size" : ""
                    }.`
                  : "Gini coefficient of status score, and the share held by the top 10%, each day. Set seeds above 1 to see how much luck matters."
              }
              table={
                <Table
                  head={["Day", "Gini (mean)", "Gini range", "Top 10% (mean)", "Top 10% range"]}
                  rows={sampleDays(data.inequality).map((r) => [
                    r.day,
                    r.gini.toFixed(3),
                    `${r.giniMin.toFixed(3)}–${r.giniMax.toFixed(3)}`,
                    pct(r.top10),
                    `${pct(r.top10Min)}–${pct(r.top10Max)}`,
                  ])}
                />
              }
            >
              <ResponsiveContainer>
                <ComposedChart data={data.inequality} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  {GRID}
                  <XAxis dataKey="day" {...AXIS} />
                  <YAxis domain={[0, 1]} tickFormatter={pct} {...AXIS} />
                  <Tooltip
                    {...TOOLTIP}
                    formatter={(v) => (Array.isArray(v) ? `${pct(Number(v[0]))}–${pct(Number(v[1]))}` : pct(Number(v)))}
                    labelFormatter={(d) => `Day ${d}`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {ran.params.seeds > 1 && (
                    <Area name="Gini range" dataKey="giniRange" stroke="none" fill={SERIES[0]} fillOpacity={0.2} legendType="none" isAnimationActive={false} />
                  )}
                  {ran.params.seeds > 1 && (
                    <Area name="Top 10% range" dataKey="top10Range" stroke="none" fill={SERIES[1]} fillOpacity={0.2} legendType="none" isAnimationActive={false} />
                  )}
                  <Line name="Gini" dataKey="gini" stroke={SERIES[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line name="Top 10% share" dataKey="top10" stroke={SERIES[1]} strokeWidth={2} dot={false} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Tier distribution over time"
              subtitle="How many players are in each tier each day."
              legend={
                <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-mute">
                  {TIERS.map((t, i) => (
                    <li key={t} className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: TIER_RAMP[i] }} aria-hidden="true" />
                      {t}
                    </li>
                  ))}
                </ul>
              }
              table={
                <Table
                  head={["Day", ...TIERS]}
                  rows={sampleDays(data.tiers).map((r) => [
                    r.day,
                    ...TIERS.map((t) => (r as unknown as Record<string, number>)[t]),
                  ])}
                />
              }
            >
              <ResponsiveContainer>
                <AreaChart data={data.tiers} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  {GRID}
                  <XAxis dataKey="day" {...AXIS} />
                  <YAxis {...AXIS} />
                  <Tooltip {...TOOLTIP} labelFormatter={(d) => `Day ${d}`} />
                  {TIERS.map((t, i) => (
                    <Area
                      key={t}
                      dataKey={t}
                      stackId="tiers"
                      stroke="#1d1714"
                      strokeWidth={2}
                      fill={TIER_RAMP[i]}
                      fillOpacity={1}
                      isAnimationActive={false}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="How fast do streaks die?"
              subtitle={"Share of each strategy's players who have never lost a streak, by day. Strategies that never miss sit together on the 100% line." + (ran.params.pop === 1 ? " With the responsive population, minimumPayer and maxPayer (always 100%) are in the table only." : "")}
              table={
                <Table
                  head={["Day", ...strategiesFor(ran.params.pop)]}
                  rows={sampleDays(data.survival).map((r) => [
                    r.day,
                    ...strategiesFor(ran.params.pop).map((s) => pct((r as unknown as Record<string, number>)[s])),
                  ])}
                />
              }
            >
              <ResponsiveContainer>
                <LineChart data={data.survival} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  {GRID}
                  <XAxis dataKey="day" {...AXIS} />
                  <YAxis domain={[0, 1]} tickFormatter={pct} {...AXIS} />
                  <Tooltip {...TOOLTIP} formatter={(v) => pct(Number(v))} labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {chartStrategies(ran.params.pop).map((s) => (
                    <Line
                      key={s}
                      dataKey={s}
                      stroke={colorIn(chartStrategies(ran.params.pop), s)}
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Paying more vs. paying reliably"
              subtitle="Median day each strategy first reaches Sovereign. Missing bars never got there."
              table={
                <Table
                  head={["Strategy", "Median day", "Reached", "Times lost Sovereign"]}
                  rows={data.sovereign.map((r) => [r.strategy, r.median ?? "never", pct(r.reached), r.lost])}
                />
              }
            >
              <ResponsiveContainer>
                <BarChart data={data.sovereign} margin={{ top: 8, right: 16, bottom: 24, left: -8 }}>
                  {GRID}
                  <XAxis dataKey="strategy" {...AXIS} interval={0} angle={-25} textAnchor="end" height={50} />
                  <YAxis {...AXIS} />
                  <Tooltip
                    {...TOOLTIP}
                    cursor={{ fill: "#3a2f27", fillOpacity: 0.4 }}
                    formatter={(v) => [`day ${v}`, "Median"]}
                  />
                  <Bar dataKey="median" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="What does one reset cost?"
              subtitle="Average status score lost per reset, by the tier the player was in when it happened."
              table={
                <Table
                  head={["Tier at reset", "Resets", "Average score lost"]}
                  rows={data.lost.map((r) => [r.tier, r.resets, r.averageLost])}
                />
              }
            >
              <ResponsiveContainer>
                <BarChart data={data.lost} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  {GRID}
                  <XAxis dataKey="tier" {...AXIS} />
                  <YAxis {...AXIS} />
                  <Tooltip
                    {...TOOLTIP}
                    cursor={{ fill: "#3a2f27", fillOpacity: 0.4 }}
                    formatter={(v) => [Math.round(Number(v)), "Avg. score lost"]}
                  />
                  <Bar dataKey="averageLost" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <section className="panel">
              <h2 className="font-display text-2xl font-semibold">The strategies</h2>
              <p className="mt-1 text-sm text-mute">
                Every simulated player follows one fixed rule. No language model plays.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {RESPONSIVE_MIX.map((spec) => {
                  const name = strategyLabel(spec);
                  return (
                    <li key={name} className="flex gap-3">
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: colorIn(strategiesFor(1), name) }}
                        aria-hidden="true"
                      />
                      <span>
                        <span className="font-semibold">{name}</span>{" "}
                        <span className="text-mute">
                          {STRATEGY_INFO[spec.kind].replace("probability p", `probability ${spec.p}`)}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
