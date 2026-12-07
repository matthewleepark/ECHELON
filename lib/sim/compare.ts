// Compare two Lab runs (A = pinned, B = current): headline metrics and which settings differ.

import type { SimSummary } from "./metrics";

type Final = SimSummary["final"];
type Size = { players: number; days: number };

export type CompareRow = {
  id: "gini" | "top10" | "sovereigns" | "resets" | "dues";
  label: string;
  a: number;
  b: number;
  delta: number;
  // Which direction means "more equal / less punishing". null = no value judgment (dues are revenue).
  better: "lower" | "higher" | null;
};

export function compareFinal(a: Final, b: Final, sizeA: Size, sizeB: Size): CompareRow[] {
  const row = (id: CompareRow["id"], label: string, x: number, y: number, better: CompareRow["better"]): CompareRow => ({
    id,
    label,
    a: x,
    b: y,
    delta: y - x,
    better,
  });
  const last = a.tiers.length - 1;
  return [
    row("gini", "Gini at end", a.gini, b.gini, "lower"),
    row("top10", "Top 10% share", a.top10, b.top10, "lower"),
    row("sovereigns", "Sovereigns at end", a.tiers[last], b.tiers[last], null),
    // No judgment: under "halve", a halved streak still counts as a loss, so gentler rules can show more.
    row("resets", "Streaks cut per player", a.resets / sizeA.players, b.resets / sizeB.players, null),
    row("dues", "Dues per player per day", a.dues / (sizeA.players * sizeA.days), b.dues / (sizeB.players * sizeB.days), null),
  ];
}

export function diffParams<T extends Record<string, number>>(a: T, b: T): { key: keyof T; a: number; b: number }[] {
  return (Object.keys(a) as (keyof T)[]).filter((k) => a[k] !== b[k]).map((k) => ({ key: k, a: a[k], b: b[k] }));
}
