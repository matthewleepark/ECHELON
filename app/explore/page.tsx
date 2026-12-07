import type { Metadata } from "next";
import { ExploreClient } from "@/components/explore/ExploreClient";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Design Explorer · Echelon" };

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <SiteHeader />
      <main className="pt-8">
        <p className="eyebrow">Design explorer</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Can a status club be fair and still pay?</h1>
        <p className="mt-3 max-w-2xl text-mute">
          An app designer is rewarded for how much people pay. Here we run every combination of a few rule changes and
          plot fairness against what the club collects, to find designs that are fairer without earning less.
        </p>
        <div className="mt-8">
          <ExploreClient />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
