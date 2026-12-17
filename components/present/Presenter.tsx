"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Exploratory } from "@/lib/sim/exploratory";

// Presentation mode for the class demo: big-text slides, arrow keys to move, N for speaker
// notes, and a button on demo slides that opens the live page in a new tab.
// Numbers come from docs/results/exploratory.json, never typed in by hand.

type Slide = { kicker: string; title: string; body: string[]; demo?: { href: string; label: string }; notes: string };

function slides(r: Exploratory | null): Slide[] {
  const g = r?.sweep.gameRules;
  const f = r?.sweep.fairestAsRich;
  const robust = r?.verdicts.filter((v) => v.robust && v.id !== "none").map((v) => v.label.toLowerCase()) ?? [];
  const shaky = r?.verdicts.filter((v) => !v.robust).map((v) => v.label.toLowerCase()) ?? [];
  return [
    {
      kicker: "TCSS 490 Moonshot",
      title: "Echelon",
      body: ["A status club that tells you exactly how it's pressuring you."],
      notes: "Introduce the team. One line: apps use streaks, ranks and countdowns to keep you paying; we built one that labels every trick.",
    },
    {
      kicker: "The problem",
      title: "Streaks, ranks and countdowns work on everyone",
      body: [
        "Status apps turn attention into a score you're afraid to lose.",
        "Most people can't name the tactic while it's happening.",
      ],
      notes: "Mention a sourced example from the patterns list (e.g. streak warnings). Ask the room who has kept a streak alive just to keep it.",
    },
    {
      kicker: "The pivot",
      title: "We stopped studying people and started studying the rules",
      body: [
        "v1 was an experiment on real users. Our professors asked us not to run it.",
        "v2: a Lab where rule-based bots play the economy, and a Game that labels every pressure.",
        "No accounts, no tracking. An AI never plays a member.",
      ],
      notes: "Be honest about the feedback; it made the project better. Emphasize the hard rules in CLAUDE.md.",
    },
    {
      kicker: "Demo 1",
      title: "The Game: every pressure gets a label",
      body: ["30 days, 25 rule-based rivals.", "Countdowns, streak warnings, rank drops, locked profiles: each one is named the moment it appears."],
      demo: { href: "/game?seed=42", label: "Open the Game (seed 42)" },
      notes: "Click End day a few times. Open a 'Why does this work?' explanation. Point out the rival is a rule, not a person (click a profile).",
    },
    {
      kicker: "Demo 2",
      title: "Spot it first",
      body: ["Same game, but the label is hidden until you name the tactic.", "Learning becomes a skill you can measure."],
      demo: { href: "/game?seed=42&spot=1", label: "Open spot-it-first mode" },
      notes: "Let someone in the audience call out the answer for one pressure.",
    },
    {
      kicker: "Demo 3",
      title: "Replay with the tactics hidden",
      body: [
        "Finish a game, then replay the same seed with no pressure at all.",
        "The debrief shows how much more you spent when the app pushed you.",
      ],
      demo: { href: "/game?seed=42&calm=1", label: "Open calm mode (seed 42)" },
      notes: "If time is short, describe it; it's a reflection for one player, not an experiment.",
    },
    {
      kicker: "The Lab",
      title: "What do the rules do on their own?",
      body: ["Thousands of bots, same seed = same result.", "Change the streak multiplier and watch inequality move."],
      demo: { href: "/lab?mult=0", label: "Open the Lab with no multiplier" },
      notes: "Pin the default run as A, then run multiplier 0 and show the comparison table.",
    },
    {
      kicker: "Finding (exploratory)",
      title: "A fairer club doesn't have to earn less",
      body:
        g && f
          ? [
              `Game rules: Gini ${g.gini.toFixed(2)}, ${g.duesPerPlayerDay.toFixed(2)} dues per player per day.`,
              `${f.label[0].toUpperCase()}${f.label.slice(1)}: Gini ${f.gini.toFixed(2)}, ${f.duesPerPlayerDay.toFixed(2)} dues.`,
              "Caveat: these bots don't respond to incentives.",
            ]
          : ["Run npm run exploratory to fill in this slide."],
      demo: { href: "/explore", label: "Open the design explorer" },
      notes: "Gini: 0 = everyone equal, 1 = one player has everything. Say 'exploratory' out loud.",
    },
    {
      kicker: "Finding (exploratory)",
      title: "Which tactics actually matter?",
      body: r
        ? [
            robust.length ? `Holds up under every assumption: the ${robust.join(", ")}.` : "No single tactic held up under every assumption.",
            shaky.length ? `Depends on our guesses: the ${shaky.join(", ")}.` : "",
            "We only claim what survives the assumption test.",
          ].filter(Boolean)
        : ["Run npm run exploratory to fill in this slide."],
      demo: { href: "/findings", label: "Open Findings" },
      notes: "This is the honesty slide: we tested our own assumptions and dropped a result that didn't hold.",
    },
    {
      kicker: "How we kept it honest",
      title: "Exploratory now, open questions next",
      body: [
        "Every result we show is labeled exploratory, with its assumptions on the Methods page.",
        "Five more questions, each with a hypothesis, are ready for a future run.",
      ],
      demo: { href: "/methods", label: "Open Methods" },
      notes: "Mention every number on Methods is pulled from the code, so it can't drift.",
    },
    {
      kicker: "Thank you",
      title: "Can you spot it now?",
      body: ["Next time an app says 'your streak ends tonight', ask who set the deadline.", "Questions?"],
      notes: "Leave the Game open for questions.",
    },
  ];
}

export function Presenter({ results }: { results: Exploratory | null }) {
  const deck = slides(results);
  const [i, setI] = useState(0);
  const [notes, setNotes] = useState(false);
  const go = useCallback((d: number) => setI((x) => Math.min(deck.length - 1, Math.max(0, x + d))), [deck.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(-1);
      } else if (e.key.toLowerCase() === "n") setNotes((n) => !n);
      else if (e.key.toLowerCase() === "f") document.documentElement.requestFullscreen?.().catch(() => {});
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const s = deck[i];
  return (
    <div className="flex min-h-screen flex-col px-6 py-6 sm:px-16">
      <div className="flex items-center justify-between text-sm text-mute">
        <Link href="/" className="font-display tracking-[0.18em] text-gold">
          ECHELON
        </Link>
        <span className="tabular-nums" aria-live="polite">
          {i + 1} / {deck.length}
        </span>
      </div>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center py-10">
        <p className="eyebrow text-base">{s.kicker}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold leading-tight sm:text-7xl">{s.title}</h1>
        <ul className="mt-8 space-y-4 text-xl text-mute sm:text-3xl">
          {s.body.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        {s.demo && (
          <a href={s.demo.href} target="_blank" rel="noreferrer" className="btn-gold mt-10 self-start px-8 py-3 text-lg">
            {s.demo.label} ↗
          </a>
        )}
      </main>

      {notes && (
        <aside className="mx-auto mb-4 w-full max-w-5xl rounded-xl border border-line p-4 text-base" aria-label="Speaker notes">
          <span className="text-gold">Notes: </span>
          {s.notes}
        </aside>
      )}

      <div className="flex items-center justify-between gap-4">
        <button className="btn-ghost" onClick={() => go(-1)} disabled={i === 0}>
          ← Back
        </button>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-velvet" aria-hidden="true">
          <div className="h-full bg-gold transition-all" style={{ width: `${((i + 1) / deck.length) * 100}%` }} />
        </div>
        <button className="btn-ghost" onClick={() => setNotes((n) => !n)} aria-pressed={notes}>
          Notes (N)
        </button>
        <button className="btn-gold" onClick={() => go(1)} disabled={i === deck.length - 1}>
          Next →
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-mute">← → to move · N for notes · F for full screen</p>
    </div>
  );
}
