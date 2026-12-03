import type { Metadata } from "next";
import { LabClient } from "@/components/lab/LabClient";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "The Lab · Echelon" };

export default function LabPage() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <SiteHeader />
      <main className="pt-8">
        <p className="eyebrow">The Lab</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">What do the rules do?</h1>
        <p className="mt-3 max-w-2xl text-mute">
          Echelon&apos;s economy, run as math. Simulated players follow simple fixed rules, and we measure whether
          status concentrates, how fast streaks die, and whether the streak multiplier runs away. Change a rule and
          run it again.
        </p>
        <div className="mt-8">
          <LabClient />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
