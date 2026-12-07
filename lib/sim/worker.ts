// Web Worker: runs simulations off the main thread so the page stays responsive.
// Only plain data goes in and out (rules, settings, results); nothing leaves the browser.

import { runMany, type ManySettings } from "./many";
import { runSweep, type Design, type SweepSettings } from "./sweep";

export type WorkerRequest =
  | { id: number; kind: "many"; settings: ManySettings }
  | { id: number; kind: "sweep"; designs: Design[]; settings: SweepSettings };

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
