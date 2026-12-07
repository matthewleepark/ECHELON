// Web Worker: runs simulations off the main thread so the page stays responsive.
// Only plain data goes in and out (rules, settings, results); nothing leaves the browser.

import { runMany, type ManySettings } from "./many";
import type { Rules } from "../economy/rules";
import { tacticAblation } from "./ablation";
import { tacticSensitivity } from "./sensitivity";
import { runSweep, type Design, type SweepSettings } from "./sweep";

export type WorkerRequest =
  | { id: number; kind: "many"; settings: ManySettings }
  | { id: number; kind: "sweep"; designs: Design[]; settings: SweepSettings }
  | { id: number; kind: "ablation"; rules: Rules; settings: { players: number; days: number; seeds: number[] } }
  | { id: number; kind: "sensitivity"; rules: Rules; settings: { players: number; days: number; seeds: number[] } };

export type WorkerResponse =
  | { id: number; kind: "progress"; done: number; total: number }
  | { id: number; kind: "done"; result: unknown }
  | { id: number; kind: "error"; message: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (msg: WorkerResponse) => void;
};

ctx.onmessage = (e) => {
  const req = e.data;
  try {
    if (req.kind === "many") {
      ctx.postMessage({ id: req.id, kind: "done", result: runMany(req.settings) });
    } else if (req.kind === "sensitivity") {
      ctx.postMessage({ id: req.id, kind: "done", result: tacticSensitivity(req.rules, req.settings) });
    } else if (req.kind === "ablation") {
      ctx.postMessage({ id: req.id, kind: "done", result: tacticAblation(req.rules, req.settings) });
    } else {
      const result = runSweep(req.designs, req.settings, (done, total) =>
        ctx.postMessage({ id: req.id, kind: "progress", done, total }),
      );
      ctx.postMessage({ id: req.id, kind: "done", result });
    }
  } catch (err) {
    ctx.postMessage({ id: req.id, kind: "error", message: err instanceof Error ? err.message : "Simulation failed" });
  }
};
