"use client";

import { useCallback, useEffect, useState } from "react";
import { PATTERNS, type PatternId } from "@/content/patterns";
import { buildQuiz, type QuizQuestion } from "@/lib/quiz/quiz";
import { summarizeQuiz, type QuizAnswer } from "@/lib/quiz/summary";
import { quizKeyAction } from "@/lib/quiz/keys";

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}

// The quiz keeps its score in memory only. Nothing is saved or sent.
export function QuizClient() {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<PatternId | null>(null);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);

  const start = () => {
    setQuestions(buildQuiz(randomSeed()));
    setIndex(0);
    setPicked(null);
    setScore(0);
    setAnswers([]);
  };
  useEffect(start, []);

  const current = questions && index < questions.length ? questions[index] : null;

  const choose = useCallback(
    (id: PatternId) => {
      if (!current || picked !== null) return;
      setPicked(id);
      setAnswers((a) => [...a, { answer: current.answer, picked: id }]);
      if (id === current.answer) setScore((s) => s + 1);
    },
    [current, picked],
  );

  const next = useCallback(() => {
    setIndex((i) => i + 1);
    setPicked(null);
  }, []);

  // Number keys 1-7 answer; Enter or → moves on. Skipped while typing in a field, with modifier keys held,
  // or when Enter lands on a focused button or link (that already clicks it, and we don't want to skip twice).
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.key === "Enter" && t && ["BUTTON", "A"].includes(t.tagName)) return;
      const action = quizKeyAction(e.key, { answered: picked !== null, optionCount: current.options.length });
      if (!action) return;
      e.preventDefault();
      if (action.type === "pick") choose(current.options[action.index]);
      else next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, picked, choose, next]);

  if (!questions) return <p className="py-20 text-center text-mute">Shuffling…</p>;

  if (index >= questions.length) {
    const summary = summarizeQuiz(answers);
    return (
      <section className="panel text-center">
        <p className="eyebrow">Done</p>
        <h2 className="mt-2 font-display text-5xl font-semibold">
          {score} of {questions.length}
        </h2>

        <div className="mx-auto mt-6 max-w-lg text-left">
          {summary.fooledBy.length === 0 ? (
            <p className="rounded-xl border border-ok/50 p-4 text-sm text-ok">
              You spotted every tactic. None of them fooled you this round.
            </p>
          ) : (
            <>
              <h3 className="font-display text-2xl font-semibold">What fooled you</h3>
              <ul className="mt-3 space-y-3">
                {summary.fooledBy.map((t) => (
                  <li key={t.id} className="rounded-xl border border-danger/40 p-3 text-sm">
                    <p className="font-semibold">
                      {PATTERNS[t.id].name}{" "}
                      <span className="font-normal text-mute">
                        · missed {t.missed} of {t.asked}
                      </span>
                    </p>
                    <p className="mt-1 text-mute">
                      You took it for{" "}
                      {t.mistakenFor.map((m, i) => (
                        <span key={m.id}>
                          {i > 0 && (i === t.mistakenFor.length - 1 ? " and " : ", ")}
                          <span className="text-cream">{PATTERNS[m.id].name}</span>
                          {m.count > 1 && ` (${m.count}×)`}
                        </span>
                      ))}
                      .
                    </p>
                    <p className="mt-1 text-cream">{PATTERNS[t.id].label}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
          {summary.spotted.length > 0 && summary.fooledBy.length > 0 && (
            <p className="mt-4 text-sm text-mute">
              Spotted every time:{" "}
              <span className="text-ok">{summary.spotted.map((t) => PATTERNS[t.id].name).join(", ")}</span>
            </p>
          )}
        </div>

        <p className="mx-auto mt-6 max-w-md text-sm text-mute">
          Every example here comes from a real app and has a source. Next time an app shows you a timer, a streak, or
          a blurred profile, you&apos;ll know what it&apos;s for.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="btn-gold" onClick={start}>
            Try again (new order)
          </button>
          <a href="/game" className="btn-ghost">
            Play the Game
          </a>
        </div>
      </section>
    );
  }

  const q = questions[index];
  const correct = picked === q.answer;

  return (
    <section className="panel">
      <p className="eyebrow">
        Question {index + 1} of {questions.length} · Score {score}
      </p>
      <h2 className="mt-3 font-display text-3xl font-semibold">{q.app}</h2>
      <p className="mt-2 text-lg">{q.example}</p>
      <p className="mt-4 text-sm text-mute">
        Which tactic is this?{" "}
        <span className="hidden sm:inline">Press 1–{q.options.length} to answer, then Enter for the next card.</span>
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {q.options.map((id, i) => {
          const isAnswer = id === q.answer;
          const style =
            picked === null
              ? "border-line hover:border-gold"
              : isAnswer
                ? "border-ok text-ok"
                : id === picked
                  ? "border-danger text-danger"
                  : "border-line opacity-60";
          return (
            <button
              key={id}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(id)}
              aria-keyshortcuts={String(i + 1)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold ${style}`}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current text-xs font-normal opacity-70"
              >
                {i + 1}
              </span>
              {PATTERNS[id].name}
              {picked !== null && isAnswer && <span className="sr-only"> (correct answer)</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="mt-4 rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm" role="status">
          <p className="font-semibold">{correct ? "Right." : `It's ${PATTERNS[q.answer].name}.`}</p>
          <p className="mt-1 text-cream">{PATTERNS[q.answer].label}</p>
          <p className="mt-1 text-mute">{PATTERNS[q.answer].whyItWorks}</p>
          <a href={q.source} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-gold underline">
            Source
          </a>
          <div className="mt-3">
            <button className="btn-gold" onClick={next}>
              {index + 1 === questions.length ? "See my score" : "Next →"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}