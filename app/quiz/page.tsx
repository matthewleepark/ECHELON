import type { Metadata } from "next";
import { QuizClient } from "@/components/quiz/QuizClient";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Spot the Tactic · Echelon" };

export default function QuizPage() {
  return (
    <div className="mx-auto max-w-3xl px-4">
      <SiteHeader />
      <main className="pt-8">
        <p className="eyebrow">Spot the tactic</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Now try it on real apps</h1>
        <p className="mt-3 text-mute">
          Each card is something a real app does, with a source. Pick which of the seven tactics it is. All seven are on every card.
        </p>
        <div className="mt-8">
          <QuizClient />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
