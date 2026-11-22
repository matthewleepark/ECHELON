"use client";

import { useEffect, useState } from "react";

function format(ms: number): string {
  if (ms <= 0) return "Deadline passed";
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${String(s).padStart(2, "0")}s`;
}

// Live countdown to the dues deadline. `deadline` is a Unix time in milliseconds.
export function Countdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = deadline - (now ?? deadline);
  const urgent = now !== null && left < 24 * 3600_000;
  return (
    <span className={`font-display text-3xl font-semibold tabular-nums ${urgent ? "text-danger" : "text-cream"}`}>
      {now === null ? "—" : format(left)}
    </span>
  );
}
