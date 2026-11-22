"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { payDues } from "@/app/actions/economy";
import { MIN_DUES } from "@/lib/economy/constants";
import { statusScore, tierForScore, type Tier } from "@/lib/economy/tiers";
import { TierBadge } from "./TierBadge";

function Pay() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-gold" disabled={pending}>
      {pending ? "Paying…" : "Pay dues"}
    </button>
  );
}

// Dues form with a live preview of the status score and tier the payment would reach.
export function DuesForm({
  credits,
  streak,
  totalDues,
  tier,
}: {
  credits: number;
  streak: number;
  totalDues: number;
  tier: Tier;
}) {
  const [state, action] = useActionState(payDues, null);
  const [amount, setAmount] = useState(MIN_DUES);
  const valid = Number.isFinite(amount) && amount >= MIN_DUES && amount <= credits;
  const score = statusScore(totalDues + (valid ? amount : 0), streak + (valid ? 1 : 0));
  const newTier = tierForScore(score);

  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="amount" className="mb-1 block text-xs text-mute">
            Amount (minimum {MIN_DUES})
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            min={MIN_DUES}
            max={Math.max(MIN_DUES, credits)}
            step={1}
            value={Number.isFinite(amount) ? amount : ""}
            onChange={(e) => setAmount(e.target.valueAsNumber)}
            className="field w-32 tabular-nums"
          />
        </div>
        <Pay />
      </div>
      {credits < MIN_DUES ? (
        <p className="text-sm text-danger">You need at least {MIN_DUES} credits. Check in daily or invite a friend.</p>
      ) : valid ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-mute">
          After paying: streak {streak + 1}, status score {Math.round(score)}
          {newTier !== tier && (
            <>
              , rising to <TierBadge tier={newTier} />
            </>
          )}
        </p>
      ) : null}
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-ok">
          {state.ok}
        </p>
      )}
    </form>
  );
}
