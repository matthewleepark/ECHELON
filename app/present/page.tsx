import type { Metadata } from "next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Exploratory } from "@/lib/sim/exploratory";
import { Presenter } from "@/components/present/Presenter";

export const metadata: Metadata = { title: "Presentation · Echelon" };

function loadExploratory(): Exploratory | null {
  const file = join(process.cwd(), "docs", "results", "exploratory.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Exploratory;
  } catch {
    return null;
  }
}

export default function PresentPage() {
  return <Presenter results={loadExploratory()} />;
}
