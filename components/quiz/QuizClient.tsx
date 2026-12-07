"use client";

import { useEffect, useState } from "react";
import { PATTERNS, type PatternId } from "@/content/patterns";
import { buildQuiz, type QuizQuestion } from "@/lib/quiz/quiz";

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

  const start = () => {
    setQuestions(buildQuiz(randomSeed()));
    setIndex(0);
    setPicked(null);
    setScore(0);
  };
  useEffect(start, []);

  if (!questions) return <p className="py-20 text-center text-mute">Shuffling…</p>;

  if (index >= questions.length) {
    return (
      <section className="panel text-center">
        <p className="eyebrow">Done</p>
        <h2 className="mt-2 font-display text-5xl font-semibold">
          {score} of {questions.length}
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-mute">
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
      <p className="mt-4 text-sm text-mute">Which tactic is this?</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {q.options.map((id) => {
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
              onClick={() => {
                setPicked(id);
                if (id === q.answer) setScore((s) => s + 1);
              }}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold ${style}`}
            >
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
            <button
              className="btn-gold"
              onClick={() => {
                setIndex((i) => i + 1);
                setPicked(null);
              }}
            >
              {index + 1 === questions.length ? "See my score" : "Next →"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
