import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CONSENT_PARAGRAPHS, CONSENT_TITLE } from "../lib/consent";

describe("consent text", () => {
  const doc = readFileSync("docs/CONSENT.md", "utf8").replace(/\r\n/g, "\n");

  it("docs/CONSENT.md matches what the app shows", () => {
    expect(doc).toContain(`## ${CONSENT_TITLE}`);
    for (const p of CONSENT_PARAGRAPHS) expect(doc).toContain(p);
  });
});
