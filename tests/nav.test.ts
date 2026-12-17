import { describe, it, expect } from "vitest";
import { NAV_LINKS, isActive } from "../lib/nav";

describe("isActive", () => {
  it("matches the link's own page", () => {
    expect(isActive("/lab", "/lab")).toBe(true);
  });

  it("matches pages inside it", () => {
    expect(isActive("/lab/run", "/lab")).toBe(true);
  });

  it("doesn't match a page that only starts with the same letters", () => {
    expect(isActive("/labels", "/lab")).toBe(false);
  });

  it("highlights nothing on the home page", () => {
    for (const l of NAV_LINKS) expect(isActive("/", l.href)).toBe(false);
  });

  it("highlights exactly one link on each menu page", () => {
    for (const page of NAV_LINKS) {
      expect(NAV_LINKS.filter((l) => isActive(page.href, l.href))).toHaveLength(1);
    }
  });

  it("handles a missing path", () => {
    expect(isActive(null, "/lab")).toBe(false);
  });
});
