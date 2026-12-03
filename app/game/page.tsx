import type { Metadata } from "next";
import { GameClient } from "@/components/game/GameClient";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "The Game · Echelon" };

export default function GamePage() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <SiteHeader />
      <main className="pt-8">
        <GameClient />
      </main>
      <SiteFooter />
    </div>
  );
}
