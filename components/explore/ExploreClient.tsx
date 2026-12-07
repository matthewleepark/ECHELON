"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { DEFAULT_RULES, type Rules } from "@/lib/economy/rules";
import { DESIGN_GRID, type DesignPoint } from "@/lib/sim/sweep";
import { useSimWorker, type SensitivityResult, type SweepResult } from "../lab/useSimWorker";
import { direction, NEGLIGIBLE } from "@/lib/sim/sensitivity";
import type { AblationRow } from "@/lib/sim/ablation";
import { toCsv } from "@/lib/sim/csv";

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const EFFECTS = [
  ["countdown", "Countdown"],
  ["streakWarning", "Streak warning"],
  ["almostThere", "Almost-there"],
  ["none", "All three"],
] as const;
const signed = (v: number) => `${v > 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;

const TACTIC_LABEL: Record<string, string> = {
  all: "All three tactics on",
  "no-countdown": "Without the countdown",
  "no-streakWarning": "Without the streak warning",
  "no-almostThere": "Without the almost-there nudge",
  none: "No tactics at all",
};

// Colors from the validated categorical order (dark surface #1d1714).
const OTHER = "#338ced";
const FRONT = "#e76624";
const DEFAULT_ID = "m0.25-wipe";
const pct = (x: number) => `${Math.round(x * 100)}%`;

function labLink(r: Rules): string {
  const q = new URLSearchParams();
  if (r.streakMultiplier !== DEFAULT_RULES.streakMultiplier) q.set("mult", String(r.streakMultiplier));
  if (r.resetMode === "halve") q.set("halve", "1");
  if (r.streakFreezes) q.set("freezes", String(r.streakFreezes));
  if (r.maxDues !== null) q.set("cap", String(r.maxDues));
  const s = q.toString();
  return s ? `/lab?${s}` : "/lab";
}

type Row = DesignPoint & { onFront: boolean; isDefault: boolean };

function PointTip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-line bg-velvet p-3 text-xs">
      <p className="font-semibold text-cream">{p.label}</p>
      {p.isDefault && <p className="text-gold">The Game&apos;s rules</p>}
      <p className="mt-1 text-mute">Gini {p.gini.mean.toFixed(2)} (seeds {p.gini.min.toFixed(2)}–{p.gini.max.toFixed(2)})</p>
      <p className="text-mute">Dues {p.duesPerPlayerDay.toFixed(2)} credits per player per day</p>
      <p className="text-mute">Live streaks at the end: {pct(p.activeStreakShare)}</p>
      {p.onFront && <p className="mt-1 text-cream">Best trade-off: nothing else is both fairer and earns more.</p>}
    </div>
  );
}

export function ExploreClient() {
  const sim = useSimWorker();
  const [settings, setSettings] = useState({ players: 500, days: 90, seeds: 3 });
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<SweepResult | null>(null);
  const [ms, setMs] = useState(0);
  const [responsive, setResponsive] = useState(false);
  const [ablation, setAblation] = useState<AblationRow[] | "running" | null>(null);

  const [sens, setSens] = useState<SensitivityResult | "running" | null>(null);

  async function runSensitivity() {
    setSens("running");
    const seeds = Array.from({ length: settings.seeds }, (_, i) => i + 1);
    setSens(await sim.sensitivity(DEFAULT_RULES, { players: settings.players, days: settings.days, seeds }));
  }

  async function runAblation() {
    setAblation("running");
    const seeds = Array.from({ length: settings.seeds }, (_, i) => i + 1);
    setAblation(await sim.ablation(DEFAULT_RULES, { players: settings.players, days: settings.days, seeds }));
  }

  function downloadSweep() {
    if (!result) return;
    download(
      "echelon-sweep.csv",
      toCsv(
        ["design", "gini_mean", "gini_min", "gini_max", "top10_share", "dues_per_player_day", "live_streak_share", "best_tradeoff"],
        rows.map((r) => [r.label, r.gini.mean.toFixed(4), r.gini.min.toFixed(4), r.gini.max.toFixed(4), r.top10.toFixed(4), r.duesPerPlayerDay.toFixed(4), r.activeStreakShare.toFixed(4), r.onFront ? "yes" : "no"]),
      ),
    );
  }

  async function go() {
    const t0 = performance.now();
    setProgress({ done: 0, total: DESIGN_GRID.length });
    const seeds = Array.from({ length: settings.seeds }, (_, i) => i + 1);
    const r = await sim.sweep(DESIGN_GRID, { players: settings.players, days: settings.days, seeds, population: responsive ? "responsive" : "fixed" }, (done, total) =>
      setProgress({ done, total }),
    );
    setResult(r);
    setMs(Math.round(performance.now() - t0));
    setProgress(null);
  }

  const rows: Row[] = useMemo(() => {
    if (!result) return [];
    const front = new Set(result.front);
    return result.points.map((p) => ({ ...p, onFront: front.has(p.id), isDefault: p.id === DEFAULT_ID }));
  }, [result]);

  const finding = useMemo(() => {
    const def = rows.find((r) => r.isDefault);
    if (!def) return null;
    const asRich = rows.filter((r) => r.duesPerPlayerDay >= def.duesPerPlayerDay * 0.95 && !r.isDefault);
    const best = asRich.sort((a, b) => a.gini.mean - b.gini.mean)[0];
    const fairest = [...rows].sort((a, b) => a.gini.mean - b.gini.mean)[0];
    return { def, best, fairest };
  }, [rows]);

  const sizes = [
    ["players", "Players per run", 100, 2000, 100],
    ["days", "Days", 30, 180, 10],
    ["seeds", "Seeds per design", 1, 5, 1],
  ] as const;

  return (
    <div className="space-y-6">
      <section className="panel">
        <h2 className="eyebrow">The sweep</h2>
        <p className="mt-2 text-sm text-mute">
          {DESIGN_GRID.length} club designs: streak multiplier 0, 0.1, 0.25, 0.5, 0.75, or 1, each with four ways of
          handling a missed cycle (wipe, halve, a streak freeze, or halve + freeze + a 60-credit dues cap). Every design
          runs on the same rule-based population and seeds, in a background worker in your browser.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {sizes.map(([key, label, min, max, step]) => (
            <div key={key}>
              <label htmlFor={key} className="mb-1 block text-xs text-mute">
                {label}
              </label>
              <input
                id={key}
                type="number"
                className="field tabular-nums"
                min={min}
                max={max}
                step={step}
                value={settings[key]}
                onChange={(e) => {
                  const v = e.target.valueAsNumber;
                  if (Number.isFinite(v)) setSettings((s) => ({ ...s, [key]: Math.min(max, Math.max(min, Math.round(v))) }));
                }}
              />
            </div>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={responsive} onChange={(e) => setResponsive(e.target.checked)} />
          Use the responsive population (adds a climber and a nudgeable player whose responses are modeled
          assumptions; exploratory)
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button className="btn-gold" onClick={go} disabled={progress !== null}>
            {progress ? "Running…" : result ? "Run the sweep again" : `Run all ${DESIGN_GRID.length} designs`}
          </button>
          {progress && (
            <div className="flex min-w-60 flex-1 items-center gap-3" role="status" aria-live="polite">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-velvet" aria-hidden="true">
                <div className="h-full bg-gold transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <span className="text-xs tabular-nums text-mute">
                {progress.done} / {progress.total}
              </span>
            </div>
          )}
          {result && !progress && (
            <span className="text-xs text-mute">
              {DESIGN_GRID.length * settings.seeds} simulations in {(ms / 1000).toFixed(1)} s
            </span>
          )}
        </div>
      </section>

      {finding && (
        <section className="panel">
          <h2 className="eyebrow">What this sweep shows</h2>
          <p className="mt-2 text-lg">
            The Game&apos;s rules end at a Gini of <strong>{finding.def.gini.mean.toFixed(2)}</strong> and collect{" "}
            <strong>{finding.def.duesPerPlayerDay.toFixed(2)}</strong> credits per player per day.
            {finding.best && finding.best.gini.mean < finding.def.gini.mean ? (
              <>
                {" "}
                <strong>{finding.best.label}</strong> collects about as much (
                {finding.best.duesPerPlayerDay.toFixed(2)}) at a Gini of{" "}
                <strong>{finding.best.gini.mean.toFixed(2)}</strong>: fairer, without earning less.
              </>
            ) : (
              <> In this sweep, no design collected as much while being fairer.</>
            )}
          </p>
          <p className="mt-2 text-sm text-mute">
            The fairest design overall is {finding.fairest.label} (Gini {finding.fairest.gini.mean.toFixed(2)}). These are
            simulation results for simple rule-based players, not predictions about real people.
          </p>
          <p className="mt-2 text-sm text-mute">
            <strong className="text-cream">Read this carefully:</strong> simulated players follow fixed rules and
            don&apos;t change how much they pay when the rules change. So dues only move when a rule changes{" "}
            <em>who keeps paying</em> (quitters stop after a reset, and a streak freeze prevents some resets) or{" "}
            <em>how much can be paid</em> (the cap). The multiplier changes who ranks where, not what anyone pays. Real
            people might react to a fairer club by paying less, or more.
          </p>
        </section>
      )}

      {result && (
        <section className="panel">
          <h2 className="font-display text-2xl font-semibold">Fairness vs. what the club collects</h2>
          <p className="mt-1 text-sm text-mute">
            Each dot is one design. Left is fairer (lower Gini); up collects more dues. Orange dots are the best
            trade-offs: no other design is both fairer and earns more. The large dot is the Game&apos;s rules.
          </p>
          <div className="mt-4 h-96">
            <ResponsiveContainer>
              <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 0 }}>
                <CartesianGrid stroke="#3a2f27" strokeDasharray="2 4" />
                <XAxis
                  type="number"
                  dataKey={(r: Row) => r.gini.mean}
                  name="Gini"
                  domain={["auto", "auto"]}
                  tickFormatter={(v) => Number(v).toFixed(2)}
                  stroke="#3a2f27"
                  tick={{ fill: "#a89a87", fontSize: 12 }}
                  label={{ value: "Gini at end (lower = fairer)", position: "bottom", fill: "#a89a87", fontSize: 12 }}
                />
                <YAxis
                  type="number"
                  dataKey="duesPerPlayerDay"
                  name="Dues"
                  domain={["auto", "auto"]}
                  tickFormatter={(v) => Number(v).toFixed(2)}
                  stroke="#3a2f27"
                  tick={{ fill: "#a89a87", fontSize: 12 }}
                  label={{ value: "Dues per player per day", angle: -90, position: "insideLeft", fill: "#a89a87", fontSize: 12 }}
                />
                <ZAxis dataKey={(r: Row) => (r.isDefault ? 400 : 110)} range={[110, 400]} />
                <Tooltip content={<PointTip />} cursor={{ stroke: "#a89a87", strokeWidth: 1 }} />
                <Legend verticalAlign="top" wrapperStyle={{ fontSize: 12 }} />
                <Scatter
                  name="Other designs"
                  data={rows.filter((r) => !r.onFront)}
                  fill={OTHER}
                  stroke="#1d1714"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Scatter
                  name="Best trade-offs"
                  data={rows.filter((r) => r.onFront)}
                  fill={FRONT}
                  stroke="#1d1714"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          <button className="mt-3 text-xs text-mute underline hover:text-cream" onClick={downloadSweep}>
            Download the sweep (CSV)
          </button>
          <details className="mt-3 text-sm" open>
            <summary className="cursor-pointer text-xs text-gold">All designs as a table</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead className="text-left text-mute">
                  <tr>
                    <th className="py-1 pr-3 font-normal">Design</th>
                    <th className="py-1 pr-3 font-normal">Gini</th>
                    <th className="py-1 pr-3 font-normal">Top 10%</th>
                    <th className="py-1 pr-3 font-normal">Dues / player / day</th>
                    <th className="py-1 pr-3 font-normal">Live streaks</th>
                    <th className="py-1 font-normal" />
                  </tr>
                </thead>
                <tbody>
                  {[...rows]
                    .sort((a, b) => a.gini.mean - b.gini.mean)
                    .map((r) => (
                      <tr key={r.id} className={`border-t border-line/50 ${r.isDefault ? "text-gold" : ""}`}>
                        <td className="py-1.5 pr-3">
                          {r.onFront && <span className="mr-1 text-[#e76624]" aria-label="best trade-off">●</span>}
                          {r.label}
                          {r.isDefault && " (Game rules)"}
                        </td>
                        <td className="py-1.5 pr-3">{r.gini.mean.toFixed(3)}</td>
                        <td className="py-1.5 pr-3">{pct(r.top10)}</td>
                        <td className="py-1.5 pr-3">{r.duesPerPlayerDay.toFixed(2)}</td>
                        <td className="py-1.5 pr-3">{pct(r.activeStreakShare)}</td>
                        <td className="py-1.5">
                          <a href={labLink(r.rules)} className="text-gold underline">
                            Open in Lab
                          </a>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      <section className="panel">
        <h2 className="font-display text-2xl font-semibold">What each tactic is worth (in the model)</h2>
        <p className="mt-2 text-sm text-mute">
          Runs the responsive population under the Game rules five times: with the countdown, streak warning and
          almost-there nudge all on, with each one removed, and with none. The nudgeable player&apos;s reactions are
          assumptions we wrote down, not measurements of people, so read the changes as &quot;what the model says if
          those assumptions held.&quot;
        </p>
        <button className="btn-ghost mt-4" onClick={runAblation} disabled={ablation === "running"}>
          {ablation === "running" ? "Running…" : ablation ? "Run again" : "Run the tactic test"}
        </button>
        {Array.isArray(ablation) && (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead className="text-left text-mute">
                  <tr>
                    <th className="py-1 pr-3 font-normal">Variant</th>
                    <th className="py-1 pr-3 font-normal">Dues / player / day</th>
                    <th className="py-1 pr-3 font-normal">Change vs. all on</th>
                    <th className="py-1 pr-3 font-normal">Streaks lost / player</th>
                    <th className="py-1 font-normal">Gini</th>
                  </tr>
                </thead>
                <tbody>
                  {ablation.map((r) => (
                    <tr key={r.id} className="border-t border-line/50">
                      <td className="py-1.5 pr-3">{TACTIC_LABEL[r.id] ?? r.id}</td>
                      <td className="py-1.5 pr-3">{r.duesPerPlayerDay.toFixed(3)}</td>
                      <td className="py-1.5 pr-3">
                        {r.id === "all" ? "—" : `${r.changeVsAll > 0 ? "+" : ""}${(r.changeVsAll * 100).toFixed(1)}%`}
                      </td>
                      <td className="py-1.5 pr-3">{r.resetsPerPlayer.toFixed(2)}</td>
                      <td className="py-1.5">{r.gini.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-mute">
              Tactics interact. Removing the streak warning can <em>raise</em> dues in this model: more players lose
              their streak, fall back to Commoner, and there the next tier is cheap enough that the almost-there nudge
              fires. A tactic&apos;s worth depends on which other tactics are running.
            </p>
            <button
              className="mt-2 text-xs text-mute underline hover:text-cream"
              onClick={() =>
                download(
                  "echelon-tactics.csv",
                  toCsv(
                    ["variant", "dues_per_player_day", "change_vs_all", "resets_per_player", "gini"],
                    ablation.map((r) => [r.id, r.duesPerPlayerDay.toFixed(4), r.changeVsAll.toFixed(4), r.resetsPerPlayer.toFixed(4), r.gini.toFixed(4)]),
                  ),
                )
              }
            >
              Download (CSV)
            </button>
          </>
        )}
      </section>

      <section className="panel">
        <h2 className="font-display text-2xl font-semibold">Does this depend on our assumptions?</h2>
        <p className="mt-2 text-sm text-mute">
          The nudgeable player&apos;s reactions are numbers we chose. This test moves each one to a lower and a higher
          value, one at a time, and reruns the tactic test (7 tactic tests, 35 runs per seed). Each cell is the change in
          dues when that tactic is removed. A cell marked <strong className="text-cream">flips</strong> means the
          direction of the effect changed, so that conclusion depends on the assumption. Changes under{" "}
          {(NEGLIGIBLE * 100).toFixed(1)}% count as about zero.
        </p>
        <button className="btn-ghost mt-4" onClick={runSensitivity} disabled={sens === "running"}>
          {sens === "running" ? "Running… (this takes a little while)" : sens ? "Run again" : "Run the assumption test"}
        </button>
        {sens && sens !== "running" && (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead className="text-left text-mute">
                  <tr>
                    <th className="py-1 pr-3 font-normal">Assumption</th>
                    <th className="py-1 pr-3 font-normal">Value</th>
                    {EFFECTS.map(([k, label]) => (
                      <th key={k} className="py-1 pr-3 font-normal">
                        Remove {label.toLowerCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[sens.baseline, ...sens.rows].map((r) => (
                    <tr key={r.id} className={`border-t border-line/50 ${r.id === "baseline" ? "text-gold" : ""}`}>
                      <td className="py-1.5 pr-3">{r.label}</td>
                      <td className="py-1.5 pr-3">{r.value ?? "0.5 / 0.8 / 3"}</td>
                      {EFFECTS.map(([k]) => {
                        const v = r.effects[k];
                        const flip = r.flipped.includes(k);
                        return (
                          <td key={k} className={`py-1.5 pr-3 ${flip ? "font-semibold text-[#e76624]" : ""}`}>
                            {direction(v) === 0 ? `≈0 (${signed(v)})` : signed(v)}
                            {flip && " flips"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3 space-y-1 text-sm text-mute">
              {EFFECTS.map(([k, label]) => {
                const flips = sens.rows.filter((r) => r.flipped.includes(k));
                const d = direction(sens.baseline.effects[k]);
                const what = d === 0 ? "has about no effect" : d < 0 ? "lowers dues when removed" : "raises dues when removed";
                return (
                  <li key={k}>
                    <strong className="text-cream">{label}:</strong> {what}
                    {flips.length === 0
                      ? " under every assumption tested (robust in this model)."
                      : `, but this changes when ${flips.map((r) => `${r.label.toLowerCase()} ${r.value}`).join("; ")} (depends on our assumptions).`}
                  </li>
                );
              })}
            </ul>
            <button
              className="mt-2 text-xs text-mute underline hover:text-cream"
              onClick={() =>
                download(
                  "echelon-assumptions.csv",
                  toCsv(
                    ["assumption", "value", ...EFFECTS.map(([k]) => `remove_${k}`), "flipped"],
                    [sens.baseline, ...sens.rows].map((r) => [
                      r.id,
                      r.value ?? "",
                      ...EFFECTS.map(([k]) => r.effects[k].toFixed(4)),
                      r.flipped.join(" "),
                    ]),
                  ),
                )
              }
            >
              Download (CSV)
            </button>
          </>
        )}
      </section>
    </div>
  );
}
