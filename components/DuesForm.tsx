"use client";

import { useState } from "react";
import { DEFAULT_RULES, type Rules } from "@/lib/economy/rules";
import { statusScore, tierForScore, type Tier } from "@/lib/economy/tiers";
import { TierBadge } from "./TierBadge";

// Dues form with a live preview of the status score and tier the payment would reach.
export function DuesForm({
  credits,
  streak,
  totalDues,
  tier,
  open,
  onPay,
  rules = DEFAULT_RULES,
}: {
  credits: number;
  streak: number;
  totalDues: number;
  tier: Tier;
  open: boolean;
  onPay: (amount: number) => void;
  rules?: Rules;
}) {
  const MIN_DUES = rules.minDues;
  const max = Math.min(credits, rules.maxDues ?? Infinity);
  const [amount, setAmount] = useState(MIN_DUES);
  const valid = Number.isFinite(amount) && amount >= MIN_DUES && amount <= max;
  const score = statusScore(totalDues + (valid ? amount : 0), streak + (valid ? 1 : 0), rules);
  const newTier = tierForScore(score, rules);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && open) onPay(amount);
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="amount" className="mb-1 block text-xs text-mute">
            Amount (minimum {MIN_DUES}
            {rules.maxDues !== null ? `, maximum ${rules.maxDues}` : ""})
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            min={MIN_DUES}
            max={Math.max(MIN_DUES, max)}
            step={1}
            value={Number.isFinite(amount) ? amount : ""}
            onChange={(e) => setAmount(e.target.valueAsNumber)}
            className="field w-32 tabular-nums"
            disabled={!open}
          />
        </div>
        <button type="submit" className="btn-gold" disabled={!open || !valid}>
          Pay dues
        </button>
      </div>
      {!open ? (
        <p className="text-sm text-mute">You've paid for this cycle. The next one opens soon.</p>
      ) : credits < MIN_DUES ? (
        <p className="text-sm text-danger">You need at least {MIN_DUES} credits. Check in daily to earn more.</p>
      ) : valid ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-mute">
          After paying: streak {streak + 1}, status score {Math.round(score)}
          {newTier !== tier && (
            <>
              , rising to <TierBadge tier={newTier} />
            </>
          )}
        </p>
      ) : (
        <p className="text-sm text-mute">Enter between {MIN_DUES} and {max} credits.</p>
      )}
    </form>
  );
}
