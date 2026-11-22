import type { Tier } from "@/lib/economy/tiers";

const STYLES: Record<Tier, string> = {
  Commoner: "border-tier-commoner/50 text-tier-commoner",
  Gentry: "border-tier-gentry/60 text-tier-gentry",
  Aristocrat: "border-tier-aristocrat/60 text-tier-aristocrat",
  Elite: "border-tier-elite/70 text-tier-elite bg-tier-elite/10",
  Sovereign: "border-tier-sovereign/70 text-tier-sovereign bg-tier-sovereign/10 shadow-[0_0_18px_-4px] shadow-tier-sovereign",
};

const MARKS: Record<Tier, string> = {
  Commoner: "◦",
  Gentry: "◆",
  Aristocrat: "◆◆",
  Elite: "♛",
  Sovereign: "♛♛",
};

export function TierBadge({ tier, size = "sm" }: { tier: Tier; size?: "sm" | "lg" }) {
  const sizing = size === "lg" ? "px-4 py-1.5 text-base" : "px-2.5 py-0.5 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${sizing} ${STYLES[tier]}`}
    >
      <span aria-hidden="true">{MARKS[tier]}</span>
      {tier}
    </span>
  );
}
