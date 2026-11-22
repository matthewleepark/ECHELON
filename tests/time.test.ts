import { describe, it, expect } from "vitest";
import { dayNumber, msUntilEndOfDay, pacificDate, todayNumber } from "../lib/economy/time";

describe("pacificDate", () => {
  it("uses Pacific time, not UTC", () => {
    // 2026-11-21 06:00 UTC is still Nov 20 in Seattle (UTC-8)
    expect(pacificDate(new Date("2026-11-21T06:00:00Z"))).toBe("2026-11-20");
    expect(pacificDate(new Date("2026-11-21T09:00:00Z"))).toBe("2026-11-21");
  });
});

describe("dayNumber", () => {
  it("counts whole days and increases by 1 per day", () => {
    expect(dayNumber("1970-01-02")).toBe(1);
    expect(dayNumber("2026-11-22") - dayNumber("2026-11-21")).toBe(1);
    expect(dayNumber("2026-12-01") - dayNumber("2026-11-30")).toBe(1);
  });
});

describe("msUntilEndOfDay", () => {
  it("counts to Pacific midnight at the end of the given day", () => {
    const now = new Date("2026-11-21T20:00:00Z"); // 12:00 noon Pacific
    const today = todayNumber(now);
    expect(msUntilEndOfDay(today, now)).toBe(12 * 3600_000);
    expect(msUntilEndOfDay(today + 2, now)).toBe((12 + 48) * 3600_000);
  });
});
