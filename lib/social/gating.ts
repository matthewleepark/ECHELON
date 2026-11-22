import { tierIndex, type Tier } from "../economy/tiers";

export type UnlockRecord = { viewer_tier: string; target_tier: string };

// CLAUDE.md: "An unlock lasts until the viewer's or target's tier changes."
export function isUnlockValid(unlock: UnlockRecord, viewerTier: Tier, targetTier: Tier): boolean {
  return unlock.viewer_tier === viewerTier && unlock.target_tier === targetTier;
}

export function canSeeFullProfile(args: {
  viewerTier: Tier;
  targetTier: Tier;
  isSelf: boolean;
  unlocks: readonly UnlockRecord[];
}): boolean {
  if (args.isSelf) return true;
  if (tierIndex(args.targetTier) <= tierIndex(args.viewerTier)) return true;
  return args.unlocks.some((u) => isUnlockValid(u, args.viewerTier, args.targetTier));
}

export function needsUnlockToConnect(viewerTier: Tier, targetTier: Tier): boolean {
  return tierIndex(targetTier) > tierIndex(viewerTier);
}

export function tierGap(viewerTier: Tier, targetTier: Tier): number {
  return Math.max(0, tierIndex(targetTier) - tierIndex(viewerTier));
}
