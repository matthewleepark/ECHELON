// All game days are Pacific-time calendar days (CLAUDE.md: check-in is once per Pacific day).

const pacificFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// "YYYY-MM-DD" for the Pacific calendar day that contains `now`.
export function pacificDate(now: Date = new Date()): string {
  return pacificFormat.format(now);
}

// Whole days since 1970-01-01 for a "YYYY-MM-DD" string. Used as the day number in dues cycles.
export function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function todayNumber(now: Date = new Date()): number {
  return dayNumber(pacificDate(now));
}

// Milliseconds until the end of Pacific day `day` (the dues deadline is the end of cycleEndDay).
export function msUntilEndOfDay(day: number, now: Date = new Date()): number {
  const today = todayNumber(now);
  const [h, m, s] = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Los_Angeles",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .split(":")
    .map(Number);
  const msIntoToday = ((h * 60 + m) * 60 + s) * 1000;
  return (day - today + 1) * 86_400_000 - msIntoToday;
}
