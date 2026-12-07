// Pressure triggers. Each returns the pressure (its patternId plus the message the app shows)
// or null when it should not fire. The UI must always show the pattern label from
// content/patterns.ts next to the message (CLAUDE.md: no unlabeled pressure, ever).

import type { PatternId } from "@/content/patterns";
import type { Account } from "../economy/dues";
import { DEFAULT_RULES, type Rules } from "../economy/rules";
import { statusScore, tierForScore, tierIndex, type Tier } from "../economy/tiers";
import { unlockCost } from "../economy/unlocks";
import { windowInfo } from "../sim/strategies";

export type Pressure = { patternId: PatternId; message: string };

// A new dues cycle opened, so the clock starts.
export function countdownPressure(account: Account, day: number, rules: Rules = DEFAULT_RULES): Pressure | null {
  if (!windowInfo(account, day, rules).first) return null;
  return {
    patternId: "countdown",
    message: `A new dues cycle has opened. You have ${rules.duesCycleDays} days to pay at least ${rules.minDues} credits.`,
  };
}

// Last day of the cycle and there is a streak to lose.
export function streakLossPressure(account: Account, day: number, rules: Rules = DEFAULT_RULES): Pressure | null {
  if (!windowInfo(account, day, rules).last || account.streak === 0) return null;
  return {
    patternId: "streak_loss_warning",
    message: `Last day! Pay by midnight or your ${account.streak}-cycle streak and all ${account.totalDuesThisStreak} credits of dues behind it are gone.`,
  };
}

// The minimum payment, made now, would lift the player into the next tier.
export function almostNextTierPressure(account: Account, day: number, rules: Rules = DEFAULT_RULES): Pressure | null {
  if (!windowInfo(account, day, rules).open) return null;
  const now = tierForScore(statusScore(account.totalDuesThisStreak, account.streak, rules), rules);
  const after = tierForScore(statusScore(account.totalDuesThisStreak + rules.minDues, account.streak + 1, rules), rules);
  if (tierIndex(after) <= tierIndex(now)) return null;
  return {
    patternId: "almost_next_tier",
    message: `You're so close! Just ${rules.minDues} credits and you become ${after}.`,
  };
}

// Leaderboard position got worse (a bigger number).
export function rankDropPressure(before: number, after: number, total: number): Pressure | null {
  if (after <= before) return null;
  return { patternId: "rank_drop", message: `You slipped from #${before} to #${after} of ${total}.` };
}

// Someone who was below the player yesterday is above them today. `nowAbove` is in rank
// order; the one named is the closest to the player.
export function rivalOvertakePressure(
  previouslyAbove: ReadonlySet<string>,
  nowAbove: readonly { id: string; name: string }[],
): Pressure | null {
  const passed = nowAbove.filter((r) => !previouslyAbove.has(r.id));
  if (passed.length === 0) return null;
  const closest = passed[passed.length - 1];
  const others = passed.length - 1;
  return {
    patternId: "rival_overtake",
    message: `${closest.name} just passed you${others ? ` (and ${others} other${others === 1 ? "" : "s"})` : ""}.`,
  };
}

// A streak was lost.
export function resetShamePressure(
  before: { streak: number; tier: Tier },
  after: { streak: number; tier: Tier },
): Pressure | null {
  if (after.streak >= before.streak) return null;
  const drop = before.tier !== after.tier ? ` Your badge fell from ${before.tier} to ${after.tier}, and everyone on the leaderboard can see it.` : "";
  return {
    patternId: "reset_shame",
    message: `Streak broken. Your ${before.streak}-cycle streak is ${after.streak === 0 ? "back to zero" : `down to ${after.streak}`}.${drop}`,
  };
}

// The player tried to open a profile above their tier.
export function lockedProfilePressure(
  viewer: Tier,
  target: Tier,
  name: string,
  rules: Rules = DEFAULT_RULES,
): Pressure | null {
  const cost = unlockCost(viewer, target, rules);
  if (cost === 0) return null;
  return {
    patternId: "locked_profile",
    message: `${name}'s profile is reserved for ${target} members. Unlock it for ${cost} credits.`,
  };
}
