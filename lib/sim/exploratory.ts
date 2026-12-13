// Exploratory results for /findings: the design sweep, the tactic test and the assumption test.
// These were NOT pre-registered. They come from the same engine but different questions,
// asked after we had seen the Lab, so they are reported separately and labeled.

import { DEFAULT_RULES } from "../economy/rules";
import { tacticAblation } from "./ablation";
import { direction, tacticSensitivity } from "./sensitivity";
import { DESIGN_GRID, runSweep, type DesignPoint } from "./sweep";

export type ExploratorySettings = { players: number; days: number; seeds: number[] };

type DesignSummary = { label: string; gini: number; giniMin: number; giniMax: number; duesPerPlayerDay: number };
const design = (p: DesignPoint): DesignSummary => ({
  label: p.label,
  gini: p.gini.mean,
  giniMin: p.gini.min,
  giniMax: p.gini.max,
  duesPerPlayerDay: p.duesPerPlayerDay,
});

export type TacticVerdict = {
  id: "countdown" | "streakWarning" | "almostThere" | "none";
  label: string;
  change: number; // change in dues when removed, with our assumptions
  direction: -1 | 0 | 1;
  robust: boolean; // same direction under every assumption tested
  changesWhen: string[];
};

export type Exploratory = {
  generatedAt: string;
  settings: ExploratorySettings;
  sweep: {
    designs: number;
    gameRules: DesignSummary;
    fairestAsRich: DesignSummary | null; // fairest design collecting at least 95% of the Game's dues
    fairest: DesignSummary;
    front: string[];
  };
  tactics: { id: string; label: string; duesPerPlayerDay: number; changeVsAll: number; resetsPerPlayer: number }[];
  verdicts: TacticVerdict[];
};

const VERDICT_LABEL: Record<TacticVerdict["id"], string> = {
  countdown: "Countdown",
  streakWarning: "Streak warning",
  almostThere: "Almost-there nudge",
  none: "All three tactics together",
};

export function buildExploratory(s: ExploratorySettings, now = new Date()): Exploratory {
  const sweep = runSweep(DESIGN_GRID, s);
  const def = sweep.points.find((p) => p.rules === DEFAULT_RULES)!;
  const byGini = [...sweep.points].sort((a, b) => a.gini.mean - b.gini.mean);
  const asRich = byGini.find((p) => p !== def && p.duesPerPlayerDay >= def.duesPerPlayerDay * 0.95) ?? null;

  const ablation = tacticAblation(DEFAULT_RULES, s);
  const sens = tacticSensitivity(DEFAULT_RULES, s);
  const verdicts = (Object.keys(VERDICT_LABEL) as TacticVerdict["id"][]).map((id) => {
    const flips = sens.rows.filter((r) => r.flipped.includes(id));
    return {
      id,
      label: VERDICT_LABEL[id],
      change: sens.baseline.effects[id],
      direction: direction(sens.baseline.effects[id]) as -1 | 0 | 1,
      robust: flips.length === 0,
      changesWhen: flips.map((r) => `${r.label.toLowerCase()} ${r.value}`),
    };
  });

  return {
    generatedAt: now.toISOString(),
    settings: s,
    sweep: {
      designs: sweep.points.length,
      gameRules: design(def),
      fairestAsRich: asRich ? design(asRich) : null,
      fairest: design(byGini[0]),
      front: sweep.front.map((id) => sweep.points.find((p) => p.id === id)!.label),
    },
    tactics: ablation.map((r) => ({
      id: r.id,
      label: r.label,
      duesPerPlayerDay: r.duesPerPlayerDay,
      changeVsAll: r.changeVsAll,
      resetsPerPlayer: r.resetsPerPlayer,
    })),
    verdicts,
  };
}
