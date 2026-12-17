// Makes the Echelon demo video: a scripted walkthrough of the site, recorded with Playwright,
// with captions drawn on the page while it records, then converted to MP4 with ffmpeg.
//
//   cd demo && npm install && npx playwright install chromium   (first time only)
//   BASE_URL=https://echelon-dusky-xi.vercel.app node make-video.mjs
//   (or start the site with `npm run dev` in the repo root and use BASE_URL=http://localhost:3000, the default)
//
// Output: demo/echelon-demo.mp4 (60-120 s, checked at the end) and demo/echelon-demo.srt (the same captions as a
// subtitle file). The script fails if the video comes out shorter than 60 s or longer than 120 s.

import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
// ffmpeg-static bundles ffmpeg for most computers. It has no build for some (for example Windows on ARM), so it is
// optional: without it, the script uses an ffmpeg installed on the PATH.
let FFMPEG = "ffmpeg";
try {
  FFMPEG = require("ffmpeg-static") || "ffmpeg";
} catch {
  // fall back to ffmpeg on the PATH
}

function ffmpeg(args, opts) {
  try {
    return execFileSync(FFMPEG, args, opts);
  } catch (e) {
    if (e.code === "ENOENT") {
      throw new Error(
        "ffmpeg wasn't found. Install it and try again: on Windows run `winget install Gyan.FFmpeg`, " +
          "on macOS `brew install ffmpeg`, then open a new terminal.",
      );
    }
    throw e;
  }
}

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const LIVE = "echelon-dusky-xi.vercel.app";
const OUT_MP4 = join(HERE, "echelon-demo.mp4");
const OUT_SRT = join(HERE, "echelon-demo.srt");
const SIZE = { width: 1280, height: 720 };
const MIN_S = 60;
const MAX_S = 120;

// Caption bar, fake cursor, and hidden scrollbars / dev badge. Injected into every page.
const OVERLAY = `
(() => {
  const css = \`
    html { scrollbar-width: none; } ::-webkit-scrollbar { display: none; }
    nextjs-portal { display: none !important; }
    #demo-caption { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 2147483647;
      max-width: 1120px; padding: 14px 26px; border-radius: 14px; background: rgba(8,8,8,.86);
      border: 1px solid rgba(212,175,95,.55); color: #fff; font: 600 25px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif;
      text-align: center; box-shadow: 0 8px 30px rgba(0,0,0,.5); pointer-events: none; }
    #demo-caption:empty { display: none; }
    #demo-cursor { position: fixed; z-index: 2147483646; width: 22px; height: 22px; margin: -11px 0 0 -11px;
      border-radius: 50%; background: rgba(255,255,255,.9); border: 3px solid #d4af5f; pointer-events: none;
      transition: left .55s ease, top .55s ease, transform .15s ease, opacity .3s ease; left: -40px; top: -40px; opacity: 0; }
    #demo-cursor.down { transform: scale(.7); }
  \`;
  const add = () => {
    if (document.getElementById("demo-caption")) return;
    const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
    const c = document.createElement("div"); c.id = "demo-caption"; c.textContent = window.__demoCaption || "";
    const k = document.createElement("div"); k.id = "demo-cursor";
    document.body.append(c, k);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();
`;

const cues = []; // { at: ms since recording start, text }
let t0 = 0;
let page;

const sleep = (ms) => page.waitForTimeout(ms);
const now = () => Date.now() - t0;

async function ensureOverlay() {
  await page.evaluate(OVERLAY);
}

async function caption(text) {
  cues.push({ at: now(), text });
  await page.evaluate((t) => {
    window.__demoCaption = t;
    const el = document.getElementById("demo-caption");
    if (el) el.textContent = t;
  }, text);
}

async function go(path) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await ensureOverlay();
  await page.evaluate((t) => {
    const el = document.getElementById("demo-caption");
    if (el) el.textContent = t;
  }, cues.at(-1)?.text ?? "");
}

// Move the visible cursor to an element, then click it.
async function click(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box) {
    await page.evaluate(({ x, y }) => {
      const k = document.getElementById("demo-cursor");
      if (k) { k.style.opacity = "1"; k.style.left = x + "px"; k.style.top = y + "px"; }
    }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await sleep(650);
    await page.evaluate(() => document.getElementById("demo-cursor")?.classList.add("down"));
  }
  await locator.click();
  await sleep(150);
  await page.evaluate(() => document.getElementById("demo-cursor")?.classList.remove("down"));
  // Park the real mouse in an empty corner so it doesn't leave hover tooltips behind, and fade the dot out.
  await page.mouse.move(4, 4);
  await sleep(350);
  await page.evaluate(() => { const k = document.getElementById("demo-cursor"); if (k) k.style.opacity = "0"; });
}

async function scrollTo(locator, block = "start") {
  await locator.first().evaluate((el, b) => el.scrollIntoView({ behavior: "smooth", block: b }), block);
  await sleep(900);
}

async function scrollBy(dy) {
  await page.evaluate((d) => window.scrollBy({ top: d, behavior: "smooth" }), dy);
  await sleep(900);
}

async function card(title, lines) {
  await page.setContent(`<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;
    justify-content:center;background:radial-gradient(circle at 50% 30%,#2a2216,#0b0a08 70%);color:#f3ead7;
    font-family:Georgia,'Times New Roman',serif;text-align:center">
    <div><div style="letter-spacing:.35em;color:#d4af5f;font:600 22px system-ui,sans-serif">ECHELON</div>
    <h1 style="font-size:64px;margin:22px 0 18px;font-weight:600">${title}</h1>
    ${lines.map((l) => `<p style="font:400 26px/1.5 system-ui,sans-serif;color:#c9bfa8;margin:6px 0">${l}</p>`).join("")}
    </div></body></html>`);
  await ensureOverlay();
}

async function scenes() {
  // 1. Title
  await card("A status app, taken apart", ["TCSS 490 Moonshot · UW Tacoma", "Tifanie Ngo & Matthew Park"]);
  await caption("Echelon: a status club, built to show how apps pressure people to pay for status.");
  await sleep(6500);

  // 2. Home page
  await go("/");
  await caption("Credits buy streaks, tiers and peeks at the people above you. Nothing here is real money.");
  await sleep(4500);
  await scrollTo(page.getByText("New here? Start with these three:"), "center");
  await caption("New visitors get a path: play the Game, take the Quiz, then open the Lab.");
  await sleep(4000);

  // 3. The Game: day 1
  await go("/game?seed=42");
  await caption("The Game: 30 days against 25 rivals. The rivals are simple rules, not people or AI.");
  await sleep(3000);
  await click(page.getByRole("button", { name: /Check in/ }));
  await scrollTo(page.locator('section[aria-labelledby="dues"]'), "center");
  await caption("Pay dues every 3 days to keep a streak. Miss one, and your status resets to zero.");
  await click(page.getByRole("button", { name: "Pay dues" }));
  await sleep(2500);

  // 4. A labeled pressure + the Pattern Guide
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await sleep(700);
  await click(page.getByRole("button", { name: /End day/ }));
  await sleep(500);
  await click(page.getByRole("button", { name: /End day/ }));
  await caption("Day 3: you slip in the rankings and a rival passes you. Each pressure gets a gold label.");
  await scrollTo(page.locator('section[aria-labelledby="today"]'), "start");
  await sleep(3500);
  await caption("“Why does this work?” explains the psychology behind the tactic, with real-app examples.");
  await click(page.locator('section[aria-labelledby="today"]').getByRole("button", { name: /Why does this work/ }).first());
  await sleep(4500);

  // 5. Fast-forward to the debrief
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await caption("Fast-forward to day 30…");
  await sleep(600);
  for (let i = 0; i < 40; i++) {
    const btn = page.getByRole("button", { name: /End day|Finish the game/ });
    if (!(await btn.count())) break;
    await btn.first().click();
    await sleep(110);
  }
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await caption("The debrief lists every tactic used on you. You can replay the same game with them hidden.");
  await sleep(5000);
  await scrollBy(420);
  await sleep(2500);

  // 6. The Quiz
  await go("/quiz");
  await page.locator("section.panel .grid button").first().waitFor();
  await caption("The Quiz: 13 real-app examples, each with a source. Which of the seven tactics is it?");
  await sleep(4500);
  await scrollTo(page.locator("section.panel").first(), "start");
  await caption("Answer with number keys 1–7. Every answer explains the tactic and links the source.");
  await sleep(1200);
  await page.keyboard.press("1");
  await sleep(700);
  await scrollTo(page.locator('section.panel [role="status"]'), "center");
  await sleep(2800);
  await page.keyboard.press("Enter");
  await sleep(400);
  await scrollTo(page.locator("section.panel").first(), "start");
  await sleep(800);
  await page.keyboard.press("6");
  await sleep(700);
  await scrollTo(page.locator('section.panel [role="status"]'), "center");
  await sleep(2000);

  // 7. The Lab
  await go("/lab");
  await caption("The Lab runs the same rules on 1,000 simulated players to see what the rules do on their own.");
  await sleep(3500);
  await click(page.getByRole("button", { name: /Run simulation/ }));
  await page.getByRole("button", { name: /Run simulation/ }).waitFor({ state: "visible" });
  await page.waitForFunction(() => ![...document.querySelectorAll("button")].some((b) => b.textContent?.includes("Running")), null, { timeout: 60000 });
  await sleep(800);
  await scrollBy(560);
  await caption("Charts show how unequal status gets, how fast streaks die, and whether paying more beats paying reliably.");
  await sleep(4500);
  await scrollBy(520);
  await sleep(3000);

  // 8. Findings
  await go("/findings");
  await caption("Findings: what the simulations turned up, plus five open questions for future testing.");
  await sleep(3500);
  await scrollBy(600);
  await sleep(3000);

  // 9. Outro
  await card("Can you spot it now?", [
    "Next time an app says “your streak ends tonight,” ask who set the deadline.",
    `Try it: ${LIVE}`,
    "No accounts. No tracking. Credits are not real money.",
  ]);
  await caption("Thanks for watching. Echelon is live and free to play.");
  await sleep(6000);
}

function srtTime(ms) {
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000), x = Math.floor(ms % 1000);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(x, 3)}`;
}

function videoSeconds(file) {
  let out = "";
  try {
    ffmpeg(["-hide_banner", "-i", file], { stdio: "pipe" });
  } catch (e) {
    if (!e.stderr) throw e;
    out = String(e.stderr);
  }
  const m = out.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!m) throw new Error("Could not read the video's duration");
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

async function main() {
  // Warm up every page first so nothing is still loading while we record.
  const browser = await chromium.launch();
  const warm = await browser.newPage();
  for (const p of ["/", "/game?seed=42", "/quiz", "/lab", "/findings"]) await warm.goto(BASE + p, { waitUntil: "networkidle" });
  await warm.close();

  const rawDir = mkdtempSync(join(tmpdir(), "echelon-demo-"));
  const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: rawDir, size: SIZE } });
  await context.addInitScript(OVERLAY);
  page = await context.newPage();
  t0 = Date.now();
  await page.setContent("<body style='background:#0b0a08'></body>");
  const start = now(); // trim the blank first moment

  await scenes();
  const end = now();
  await context.close();
  await browser.close();

  const raw = join(rawDir, readdirSync(rawDir).find((f) => f.endsWith(".webm")));
  const length = (end - start) / 1000;
  ffmpeg(["-y", "-hide_banner", "-loglevel", "error", "-ss", String(start / 1000), "-i", raw,
    "-t", String(length), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-an", OUT_MP4], { stdio: "inherit" });
  rmSync(rawDir, { recursive: true, force: true });

  // Same captions as a subtitle file.
  const srt = cues.map((c, i) => {
    const from = Math.max(0, c.at - start);
    const to = (cues[i + 1]?.at ?? end) - start;
    return `${i + 1}\n${srtTime(from)} --> ${srtTime(to)}\n${c.text}\n`;
  }).join("\n");
  writeFileSync(OUT_SRT, srt);

  const secs = videoSeconds(OUT_MP4);
  console.log(`Wrote ${OUT_MP4} (${secs.toFixed(1)} s) and ${OUT_SRT} (${cues.length} captions)`);
  if (secs < MIN_S || secs > MAX_S) {
    throw new Error(`The video is ${secs.toFixed(1)} s; it must be between ${MIN_S} and ${MAX_S} s.`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
