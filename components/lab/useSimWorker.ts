"use client";

import { useCallback, useEffect, useRef } from "react";
import { runMany, type ManySettings } from "@/lib/sim/many";
import type { Rules } from "@/lib/economy/rules";
import { tacticAblation, type AblationRow } from "@/lib/sim/ablation";
import { tacticSensitivity } from "@/lib/sim/sensitivity";

export type SensitivityResult = ReturnType<typeof tacticSensitivity>;
import { runSweep, type Design, type DesignPoint, type SweepSettings } from "@/lib/sim/sweep";
import type { WorkerRequest, WorkerResponse } from "@/lib/sim/worker";

export type ManyResult = ReturnType<typeof runMany>;
export type SweepResult = { points: DesignPoint[]; front: string[] };

// Omit "id" from each member of the union (plain Omit would merge them).
type Request = WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, "id"> : never) : never;

type Pending = {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
  onProgress?: (done: number, total: number) => void;
};

// Runs simulations in a Web Worker. If workers aren't available, runs them on the page.
// Only the newest request of each kind matters; older results are ignored by the caller.
export function useSimWorker() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const nextId = useRef(1);

  useEffect(() => {
    try {
      const w = new Worker(new URL("../../lib/sim/worker.ts", import.meta.url));
      w.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const msg = e.data;
        const p = pending.current.get(msg.id);
        if (!p) return;
        if (msg.kind === "progress") p.onProgress?.(msg.done, msg.total);
        else {
          pending.current.delete(msg.id);
          if (msg.kind === "done") p.resolve(msg.result);
          else p.reject(new Error(msg.message));
        }
      };
      worker.current = w;
    } catch {
      worker.current = null;
    }
    const map = pending.current;
    return () => {
      worker.current?.terminate();
      worker.current = null;
      map.clear();
    };
  }, []);

  const send = useCallback(<T,>(req: Request, onProgress?: Pending["onProgress"]) => {
    const w = worker.current;
    const id = nextId.current++;
    if (!w) {
      // Fallback: run on the main thread, after a tick so the UI can repaint.
      return new Promise<T>((resolve, reject) =>
        setTimeout(() => {
          try {
            const r = req as WorkerRequest;
            resolve(
              (r.kind === "many"
                ? runMany(r.settings)
                : r.kind === "sensitivity"
                  ? tacticSensitivity(r.rules, r.settings)
                : r.kind === "ablation"
                  ? tacticAblation(r.rules, r.settings)
                  : runSweep(r.designs, r.settings, onProgress)) as T,
            );
          } catch (e) {
            reject(e as Error);
          }
        }, 20),
      );
    }
    return new Promise<T>((resolve, reject) => {
      pending.current.set(id, { resolve: resolve as (v: unknown) => void, reject, onProgress });
      w.postMessage({ ...req, id } as WorkerRequest);
    });
  }, []);

  const many = useCallback((settings: ManySettings) => send<ManyResult>({ kind: "many", settings }), [send]);
  const sweep = useCallback(
    (designs: Design[], settings: SweepSettings, onProgress?: (done: number, total: number) => void) =>
      send<SweepResult>({ kind: "sweep", designs, settings }, onProgress),
    [send],
  );

  const ablation = useCallback(
    (rules: Rules, settings: { players: number; days: number; seeds: number[] }) =>
      send<AblationRow[]>({ kind: "ablation", rules, settings }),
    [send],
  );

  const sensitivity = useCallback(
    (rules: Rules, settings: { players: number; days: number; seeds: number[] }) =>
      send<SensitivityResult>({ kind: "sensitivity", rules, settings }),
    [send],
  );

  return { many, sweep, ablation, sensitivity };
}
