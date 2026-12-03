"use client";

import { useState } from "react";
import { PATTERNS, type PatternId } from "@/content/patterns";
import type { Tier } from "@/lib/economy/tiers";
import { fallbackText } from "@/lib/guide/fallback";

export type GuideContext = { tier: Tier; streak: number; day: number };

type Explanation = { text: string; source: "ai" | "fallback" };

// The label that must sit next to every pressure (CLAUDE.md: no unlabeled pressure),
// plus the "Why does this work?" button that asks the Pattern Guide.
export function PatternTag({ patternId, context }: { patternId: PatternId; context: GuideContext }) {
  const card = PATTERNS[patternId];
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [explanation, setExplanation] = useState<Explanation | null>(null);

  async function ask() {
    setState("loading");
    try {
      // Only structured game context is sent: pattern, tier, streak, day.
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patternId, tier: context.tier, streak: context.streak, day: context.day }),
      });
      const data = (await res.json()) as Partial<Explanation>;
      if (typeof data.text === "string" && data.text) {
        setExplanation({ text: data.text, source: data.source === "ai" ? "ai" : "fallback" });
      } else {
        setExplanation({ text: fallbackText(card), source: "fallback" });
      }
    } catch {
      setExplanation({ text: fallbackText(card), source: "fallback" });
    }
    setState("done");
  }

  return (
    <div className="mt-3 rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
      <p>
        <span className="eyebrow mr-2">Pattern · {card.name}</span>
      </p>
      <p className="mt-1 text-cream">{card.label}</p>
      {state === "idle" && (
        <button type="button" onClick={ask} className="mt-2 text-xs font-semibold text-gold hover:text-gold-bright">
          Why does this work? →
        </button>
      )}
      {state === "loading" && <p className="mt-2 text-xs text-mute">Asking the Pattern Guide…</p>}
      {state === "done" && explanation && (
        <div className="mt-2 space-y-2">
          <p className="text-mute">{explanation.text}</p>
          <p className="text-[0.7rem] text-mute/80">
            {explanation.source === "ai"
              ? "Written by the Pattern Guide (Claude Haiku), using only this pattern's card."
              : "From the pattern card (the AI guide is unavailable right now)."}
          </p>
          {card.examples.length > 0 && (
            <details className="text-xs text-mute">
              <summary className="cursor-pointer text-gold">Real-world examples and sources</summary>
              <ul className="mt-2 space-y-1">
                {card.examples.map((ex) => (
                  <li key={ex.source + ex.app}>
                    <span className="text-cream">{ex.app}:</span> {ex.example}{" "}
                    <a href={ex.source} target="_blank" rel="noreferrer" className="underline hover:text-cream">
                      Source
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
