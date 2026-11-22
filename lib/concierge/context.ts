import { MIN_DUES } from "../economy/constants";
import { nextTier, type Tier } from "../economy/tiers";

export const CONCIERGE_DAILY_LIMIT = 10;

export type ConciergeKind = "greeting" | "nudge";

export type StandingFacts = {
  tier: Tier;
  streak: number;
  credits: number;
  statusScore: number;
  daysUntilDuesDeadline: number;
  checkedInToday: boolean;
};

export function canSendConcierge(countToday: number): boolean {
  return countToday < CONCIERGE_DAILY_LIMIT;
}

// The user message sent to the model. Facts only: no names, emails, or anything the user wrote.
export function standingMessage(facts: StandingFacts, kind: ConciergeKind): string {
  const next = nextTier(facts.statusScore);
  const lines = [
    `Tier: ${facts.tier}`,
    `Streak: ${facts.streak} cycle${facts.streak === 1 ? "" : "s"}`,
    `Credits: ${facts.credits}`,
    `Status score: ${Math.round(facts.statusScore)}`,
    next ? `Next tier: ${next.tier}, ${next.pointsNeeded} status points away` : "Next tier: none, already at the top",
    `Dues deadline: ${facts.daysUntilDuesDeadline <= 0 ? "today" : `in ${facts.daysUntilDuesDeadline} day(s)`} (minimum ${MIN_DUES} credits)`,
    `Checked in today: ${facts.checkedInToday ? "yes" : "no"}`,
  ];
  const ask =
    kind === "greeting"
      ? "Greet the member as they arrive and comment on their standing."
      : "Give the member one pointed nudge about their dues, streak, or climbing to the next tier.";
  return `${lines.join("\n")}\n\n${ask}`;
}
