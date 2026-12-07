import { TIERS } from "../economy/tiers";
import type { SimResult } from "./runner";

// Gini coefficient (0 = everyone equal, near 1 = one member holds everything).
export function gini(values: readonly number[]): number {
  const n = values.length;
  const total = values.reduce((a, b) => a + b, 0);
  if (n === 0 || total === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  let weighted = 0;
  for (let i = 0; i < n; i++) weighted += (i + 1) * sorted[i];
  return (2 * weighted) / (n * total) - (n + 1) / n;
}

// Share of the total held by the top `fraction` of members (at least one member).
export function topShare(values: readonly number[], fraction: number): number {
  const total = values.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  const k = Math.max(1, Math.ceil(values.length * fraction));
  const top = [...values].sort((a, b) => b - a).slice(0, k);
  return top.reduce((a, b) => a + b, 0) / total;
}

// Members per tier, Commoner to Sovereign, from tier indexes.
export function tierCounts(tiers: readonly number[]): number[] {
  const counts: number[] = Array(TIERS.length).fill(0);
  for (const t of tiers) counts[t]++;
  return counts;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function membersOf(result: SimResult, strategy?: string): number[] {
  return result.members.filter((m) => strategy === undefined || m.strategy === strategy).map((m) => m.id);
}

// Streak survival: for each day, the fraction of members (optionally of one strategy)
// who have not lost a streak yet.
export function survivalCurve(result: SimResult, strategy?: string): number[] {
  const ids = membersOf(result, strategy);
  if (ids.length === 0) return result.days.map(() => 0);
  const firstReset = new Map<number, number>();
  for (const r of result.resets) if (!firstReset.has(r.member)) firstReset.set(r.member, r.day);
  return result.days.map(({ day }) => ids.filter((id) => (firstReset.get(id) ?? Infinity) > day).length / ids.length);
}

// Lengths (in cycles) of streaks that ended in a reset, optionally for one strategy.
export function lostStreakLengths(result: SimResult, strategy?: string): number[] {
  const ids = new Set(membersOf(result, strategy));
  return result.resets.filter((r) => ids.has(r.member)).map((r) => r.streakLost);
}

export type SovereignStats = { total: number; reached: number; median: number | null; lostSovereign: number };

// Day each member first reached Sovereign, summarized per strategy, plus how many
// resets happened while the member was Sovereign.
export function daysToSovereign(result: SimResult): Record<string, SovereignStats> {
  const out: Record<string, SovereignStats> = {};
  const sovereign = TIERS.length - 1;
  for (const m of result.members) {
    const s = (out[m.strategy] ??= { total: 0, reached: 0, median: null, lostSovereign: 0 });
    s.total++;
    if (result.firstSovereignDay[m.id] !== null) s.reached++;
  }
  for (const name of Object.keys(out)) {
    const days = membersOf(result, name)
      .map((id) => result.firstSovereignDay[id])
      .filter((d): d is number => d !== null);
    out[name].median = median(days);
  }
  for (const r of result.resets) {
    if (r.tierAtReset === sovereign) out[result.members[r.member].strategy].lostSovereign++;
  }
  return out;
}

// Average status score lost per reset, by the tier the member was in when it reset.
export function scoreLostByTier(result: SimResult): { tier: string; resets: number; averageLost: number }[] {
  return TIERS.map((tier, t) => {
    const rs = result.resets.filter((r) => r.tierAtReset === t);
    const sum = rs.reduce((a, r) => a + r.scoreLost, 0);
    return { tier, resets: rs.length, averageLost: rs.length ? sum / rs.length : 0 };
  });
}

// Everything the Lab page and the pre-registration script show for one run.
export function summarize(result: SimResult) {
  const last = result.days.at(-1);
  const strategies = [...new Set(result.members.map((m) => m.strategy))];
  return {
    strategies,
    gini: result.days.map((d) => gini(d.scores)),
    top10: result.days.map((d) => topShare(d.scores, 0.1)),
    tiers: result.days.map((d) => tierCounts(d.tiers)),
    survival: Object.fromEntries(strategies.map((s) => [s, survivalCurve(result, s)])) as Record<string, number[]>,
    medianLostStreak: Object.fromEntries(
      strategies.map((s) => [s, median(lostStreakLengths(result, s))]),
    ) as Record<string, number | null>,
    sovereign: daysToSovereign(result),
    lostByTier: scoreLostByTier(result),
    final: {
      gini: last ? gini(last.scores) : 0,
      top10: last ? topShare(last.scores, 0.1) : 0,
      tiers: last ? tierCounts(last.tiers) : Array(TIERS.length).fill(0),
      resets: result.resets.length,
      dues: result.spentOnDues.reduce((a, b) => a + b, 0), // total credits paid in dues
    },
  };
}

export type SimSummary = ReturnType<typeof summarize>;
