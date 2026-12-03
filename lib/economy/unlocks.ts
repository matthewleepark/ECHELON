import { DEFAULT_RULES, type Rules } from "./rules";
import { tierIndex, type Tier } from "./tiers";

// Cost in credits for `viewer` to see the full profile of `target`.
// Viewing your own tier or lower is free. Each tier above costs `unlockCostPerGap`.
export function unlockCost(viewer: Tier, target: Tier, rules: Rules = DEFAULT_RULES): number {
  const gaps = Math.max(0, tierIndex(target) - tierIndex(viewer));
  return gaps * rules.unlockCostPerGap;
}
