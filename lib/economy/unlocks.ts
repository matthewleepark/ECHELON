import { UNLOCK_COST_PER_GAP } from "./constants";
import { tierIndex, type Tier } from "./tiers";

// Cost in credits for `viewer` to see the full profile of `target`.
// Viewing your own tier or lower is free. Each tier above costs UNLOCK_COST_PER_GAP.
export function unlockCost(viewer: Tier, target: Tier): number {
  const gaps = Math.max(0, tierIndex(target) - tierIndex(viewer));
  return gaps * UNLOCK_COST_PER_GAP;
}
