# Echelon — Development Log

Newest entries at the top. Add an entry at the end of every work session.

Template:

```
## YYYY-MM-DD — Name
**Did:** 
**Decided:** 
**Next:** 
**Open questions:** 
```

## 2026-12-16 (demo) — Tifanie Ngo
**Did:** Made the demo video with Claude Code. `demo/make-video.mjs` records a scripted Playwright walkthrough of the site (home, Game with seed 42, a labeled pressure and the Pattern Guide, the debrief, the Quiz with number keys, the Lab, Findings), draws captions on screen while it records, converts it to MP4 with ffmpeg, and fails if the result isn't 60–120 seconds. Output: `demo/echelon-demo.mp4` (about 106 s, 1280×720, captions burned in) and `demo/echelon-demo.srt`. How to rerun it is in `demo/README.md`.
**Next:** Submit the video.

## 2026-12-16 (late night) — Tifanie Ngo
**Did:** Added a "New here? Start with these three" line under the home page buttons: Play the Game (about 10 minutes), Take the Quiz, Open the Lab, as numbered links. Checked on desktop and phone widths; links work, no page errors, 185 tests pass.
**Next:** Record the demo video against the live site, following the same three steps.

## 2026-12-16 (night) — Tifanie Ngo
**Did:** Quiz keyboard shortcuts: press 1–7 to answer and Enter or → for the next card. Each option shows its number, and a hint appears on wider screens. Shortcuts are ignored while typing in a field, with Ctrl/Cmd/Alt held, or when Enter lands on a focused button (so it never skips two cards). `lib/quiz/keys.ts` with 5 new tests (185 total); played a full quiz by keyboard in a browser with no errors.
**Next:** Record the demo video against the live site.

## 2026-12-16 (evening) — Tifanie Ngo
**Did:** Updated the home page's Findings card to match the open-questions framing (#11). The top menu now highlights the page you're on in gold and marks it as the current page for screen readers (`components/NavLinks.tsx`, `lib/nav.ts`, 6 new tests). The menu also wraps onto a second line on narrow screens instead of running off the edge.
**Next:** Record the demo video against the live site.

## 2026-12-16 (later) — Tifanie Ngo
**Did:** Added a team credit to the site footer (#9). Removed mentions of the research lead from CLAUDE.md, PLAN.md, `content/patterns.ts`, `lib/guide/prompt.ts` and `docs/CATALOG.md`; their tasks now belong to both of us.
**Decided:** The team is the two of us; there is no third teammate. `docs/PROPOSAL.md` and older LOG entries still mention the research lead, because they record what was true at the time.
**Next:** Fix the home page's Findings card, highlight the current page in the menu, then record the demo video.

## 2026-12-16 — Tifanie Ngo
**Did:** Merged the quiz changes (#5: all seven tactics on every card, and a "What fooled you" breakdown) and deployed the site to Vercel from a fork, so changes go live after a fork sync. Reframed the five questions in `docs/PREREG.md` as open questions for future testing: each empty "Our prediction" line is now a hypothesis (drafted with Claude, for the team to review). Updated `/findings`, the Methods page, the presentation slide, README and CLAUDE.md to match.
**Decided:** Not to run the five questions before the final submission. The hypotheses were written after we had seen the Lab and the exploratory results, so they are labeled hypotheses for future testing, not pre-registered predictions.
**Next:** Record the demo video against the live site. Revisit the hypotheses in a future update.

## 2026-12-13 (later) — Claude Code session (for Matthew Park)
**Did:**
- **Spot it first (Game):** `/game?spot=1`, or a button in the sidebar or debrief. Each pressure in "Today in the club" is marked "Pressure tactic (label hidden)" with three choices (seeded) plus "Show me"; the label appears right after the answer. Score in the banner and the debrief. `lib/game/spot.ts`, guesses kept in game state (browser only). The persistent labels (countdown under Dues, rank, locked profiles) stay visible, so the pressure is never unmarked.
- **Presentation mode (`/present`):** 11 big-text slides for the class demo; arrows/space to move, N for speaker notes, F for full screen; demo slides open the live page (seed 42) in a new tab. Finding slides read `docs/results/exploratory.json`. Linked from the footer.
**Tested:** 170 tests; lint and build pass; headless Edge check (a full spot-mode game, slides and notes), no page errors.
**Open question:** the always-visible countdown label under Dues gives away countdown answers in spot mode. Fine for now; it keeps the "every pressure is labeled" rule.

## 2026-12-13 — Claude Code session (for Matthew Park)
**Did:** Three additions aimed at the final submission.
- **Replay with tactics hidden (Game):** calm mode (`/game?calm=1`, `newGame(seed, variant, { calm, compareTo })`) records no pressures and hides the countdown, nudges, rank and leaderboard; same rules and rivals. The debrief offers the replay and then shows "With tactics vs. without" (spent, score, tier, rank, resets, tactics shown). Framed as a reflection, not an experiment. `lib/game/calm.ts`.
- **Findings, exploratory section:** `npm run exploratory` (500 players, 90 days, seeds 1–5) writes `docs/results/exploratory.json` via `lib/sim/exploratory.ts`; `/findings` shows the sweep trade-off and a robust / not-robust verdict per tactic, clearly separated from the pre-registered questions. Never touches the prereg run.
- **Methods page (`/methods`):** rules, bots, assumptions with tested ranges, the experiments, pre-registered vs. exploratory, what the AI does, limits. Every number is imported from the code.
**Tested:** 164 tests; lint and build pass; headless Edge check (calm replay end to end, /findings, /methods), no page errors.
**Next:** PREREG predictions, then `npm run prereg`. Deploy to Vercel. Rerun `npm run exploratory` if the engine changes.

## 2026-12-06 (late night) — Claude Code session (for Matthew Park)
**Did:** Added an A/B compare to the Lab.
- "Pin this run as A", change settings, run again: overlaid Gini lines (A dashed), a table of headline metrics with the change, and a list of which settings changed (warns when the seed changed, since part of the difference is chance).
- `SimSummary.final` now includes total `dues`. `lib/sim/compare.ts` has `compareFinal` and `diffParams` (tested).
- Only Gini and top-10% share are marked "fairer"/"less fair". Streak cuts get no judgment: a halved streak still counts as a cut, so the fairer club shows more cuts (1.28 vs 1.14 per player) while being more equal (Gini 0.355 vs 0.440).
**Tested:** 157 tests; lint and build pass; headless Edge check, no page errors.
**Next:** PREREG predictions are still owed by the team.

## 2026-12-06 (night) — Claude Code session (for Matthew Park)
**Did:** Added an assumption (sensitivity) test for the tactic results.
- The nudgeable player's reaction rates are now parameters (`Response`: countdownFactor 0.5, warningSave 0.8, nudgeLimit 3 by default; old behavior unchanged).
- `lib/sim/sensitivity.ts` moves each one to a low and a high value and reruns the tactic test. Changes under 0.5% count as about zero, so noise isn't called a flip.
- `/explore` has a "Does this depend on our assumptions?" table, a plain-language verdict per tactic, and a CSV.
- Result (500 players, 90 days, seeds 1–3): removing the almost-there nudge, or all tactics, lowers dues under every assumption tested. The countdown has about no effect. The streak-warning paradox (+1.8%) disappears when the nudge only works up to 2× the minimum, so it is not robust.
**Tested:** 154 tests; lint and build pass; headless Edge check, no page errors.
**Next:** Same as before (PREREG predictions). If responsive results go in FINDINGS, report only the robust ones as conclusions.

## 2026-12-06 (evening) — Claude Code session (for Matthew Park)
**Did:** Added a responsive population and a tactic ablation (exploratory, not pre-registered).
- New strategies: `climber` (pays just enough to reach the next tier) and `nudgeable(p, tactics)` (reacts to the countdown, the streak warning and the almost-there nudge). Their reactions are modeled assumptions, not measured behavior.
- `responsiveMix` / `populationFor("fixed" | "responsive")`; `equalMix` and the pre-registered mix are unchanged.
- `lib/sim/ablation.ts`: dues with all tactics on, each one removed, and none.
- Lab: a population select (`?pop=1`) and a "Download data (CSV)" button. Explore: a population checkbox, a sweep CSV, and a "What each tactic is worth (in the model)" section with its own CSV.
- Result (500 players, 90 days, seeds 1–3): removing the almost-there nudge −3.0% dues; no tactics −5.2%; removing the streak warning **+1.8%** (more resets drop players to Commoner, where the nudge is cheap enough to fire). Tactics interact.
**Tested:** 148 tests; lint and build pass; headless Edge check of /lab?pop=1 and /explore, no page errors.
**Next:** Team still writes PREREG predictions before `npm run prereg`. Decide whether the responsive results belong in FINDINGS as exploratory.
**Open questions:** Are the nudgeable reaction rates (halved miss chance, 80% last-day save, 3× minimum nudge limit) reasonable to state as assumptions?

## 2026-12-06 (later) — Claude Code session (for Matthew Park)
**Did:**
- **Design explorer (`/explore`):** `lib/sim/sweep.ts` defines 24 designs (multiplier 0/0.1/0.25/0.5/0.75/1 × wipe, halve, freeze, or halve+freeze+cap 60). It scores each by mean Gini (with the seed range), top-10% share, dues per player per day, and share of live streaks at the end, then finds the Pareto front. A scatter plot with a table links each design into the Lab.
- **Web Worker** (`lib/sim/worker.ts`, `components/lab/useSimWorker.ts`): the Lab and the explorer simulate off the main thread, falling back to the page if workers aren't available. A full sweep (72 simulations) takes about 1.5 s.
- **Multi-seed bands** (`lib/sim/many.ts`): the Lab's new "Seeds to average" setting shows mean lines with min–max bands. The subtitle states the day-90 range, because at 1,000 players it's only about ±0.001.
- **Game rule variants:** `GAME_VARIANTS` (standard, no-multiplier, fairer) via `newGame(seed, variant)`, `/game?rules=…`, a picker in the sidebar, and "Replay these rivals in a fairer club" in the debrief. The dues form and score formula follow the variant. Standard stays the default.

**Checked:**
- `npm run lint` clean, `npm test` 134 passing, `npm run build` passes.
- Headless Edge: the explorer sweep completed with a finding, Lab bands rendered, and `/game?seed=7&rules=fairer` showed the 60 cap and switched variants.
- Earlier checks (seed replay, quiz, Lab URL) still pass, with no console errors.

**Finding (simulation only):** the Game's rules end at Gini 0.44 and 7.03 dues per player per day. "Multiplier 0, halve + 1 freeze + cap 60" ends at Gini 0.30 and 7.25.

**Caveat:** simulated players don't respond to incentives, so dues only change through quitters (a freeze prevents some resets) and the cap. The explorer page says this.

**Next:** Decide whether the explorer finding goes in the demo or Findings. It isn't pre-registered, so label it exploratory.

**Open questions:** Should strategies respond to the rules (for example, pay more when the multiplier is higher) in a future version? That would make the revenue axis meaningful.

---

## 2026-12-06 — Claude Code session (for Matthew Park)
**Did:**
- **Fairer club rules (shared economy file):** added `resetMode` ("wipe" or "halve"), `streakFreezes`, and `maxDues` to `Rules`. The defaults keep the Game's rules exactly as before.
  - The sim now counts any streak loss as a reset, and `scoreLost` is the score before minus the score after.
  - `maxPayer` and `random` stay under the dues cap.
- **Game:**
  - `/game?seed=N` replays the same game, and the seed stays in the URL.
  - Added a player action log (the save format is now v3).
  - The debrief gained "What you did when it happened" (same-day reactions to each tactic) and "What if you had followed a rule?" (the same 30 days replayed as minimumPayer, lateRiser and maxPayer).
- **Quiz:** `/quiz` asks about the 13 sourced examples with 4 options each, shuffled with a seed.
- **Lab:** fairer-club controls with a "Try a fairer club" preset (halve, 1 freeze, cap 60); settings in the URL plus "Copy link"; and "Explain this run" via the new `/api/explain`.
- **`/api/explain`:** numbers-only allowlist validation, 20 calls per 10 min per IP, a cache, and a template fallback. The key is read only in the route.

**Decided:**
- Chose a streak freeze over a grace day, because grace days make dues windows overlap so a player could pay twice in one day.
- Halving only applies when exactly one cycle was missed; missing several at once still wipes.
- A freeze is used only if enough are left to cover every missed cycle.
- Same-day reactions are labeled in the UI as correlation, not proof.

**Checked:**
- `npm run lint` clean, `npm test` 122 passing, `npm run build` passes.
- In headless Edge: `/game?seed=7` gave identical leaderboards in two fresh browsers, and a full game showed both new debrief sections.
- Answered all 13 quiz questions.
- `/lab?mult=0&seed=3` loaded those settings.
- The fairer-club preset dropped Gini from 0.44 to 0.35 (1,000 players, 90 days, seed 1). "Explain this run" showed the fallback with no key.
- No console errors anywhere.

**Next:** Same as 2026-12-02 (predictions, CATALOG check, deploy, try the guide and explain with a real key).

**Open questions:** Under "halve", streaks lost goes up (1,276 vs 1,142) because a halving counts as a reset. Should the Findings or Lab explain that, or count halvings separately?

---

## 2026-12-02 — Claude Code session (for Matthew Park)
**Did:** Built v2 end to end from CLAUDE.md and PLAN.md.
- **Teardown:** removed Supabase, auth pages, middleware, server actions, member pages, event logging, consent, cron + `vercel.json`, the v1 concierge, `lib/social`, and their tests. Removed `@supabase/*` and the `test:db` script; added `recharts` and `tsx`.
- **Economy (shared file):** removed `INVITE_REWARD`. Added `lib/economy/rules.ts` (`Rules`, `DEFAULT_RULES`, `withRules`). Every economy function now takes an optional `rules` argument that defaults to `constants.ts`, so existing behavior and tests are unchanged.
- **Lab:** `lib/sim` (seeded mulberry32 RNG, the 7 strategies, `runSimulation`, metrics) and `scripts/run-prereg.ts` (`npm run prereg`, plus `--smoke`).
- **Game:** `lib/game` (30-day loop, 25 rivals driven by Lab strategies with invented names, the 7 pressure triggers, debrief).
- **Guide:** `content/patterns.ts`, `lib/guide` and `app/api/guide` (validation that rejects unknown fields, 30 per 10 min IP limit, cache by pattern + tier bucket, card fallback; the key is read only in the route).
- **Pages:** `/`, `/game`, `/lab` (Recharts, palettes checked for color-blind safety), `/findings`.
- **Docs:** `docs/PREREG.md` draft (predictions blank), `docs/CATALOG.md` draft (14 sourced examples), new README and `.env.example`.

**Decided:**
- Every simulated player checks in daily.
- `forgetful` decides whether to miss on the first day of each window.
- `quitter` is `forgetful(0.1)` until its first reset (a minimum payer never resets, so it needs some chance to miss).
- `unlockHunter` keeps enough credits for the next minimum payment.
- The equal mix splits forgetful's share between p = 0.1 and 0.25 for Q2.
- Guide responses are cached by (pattern, tier bucket), so only those two things go to the model; streak and day are validated but not sent.
- Game ties on the leaderboard list rivals above the player.

**Checked:**
- `npm run lint` clean, `npm test` 97 passing, `npm run build` passes.
- Played a full 30-day game and the Lab in headless Edge against `next start`.
- Every page loads with no console errors.
- The guide falls back to card text with no API key.
- Turning the multiplier off in the Lab drops Gini from 0.44 to 0.39 (1,000 players, 90 days, seed 1).

**Next:**
- Builders A + B: confirm the PREREG settings above and write predictions, then `npm run prereg`.
- Research lead: re-check every CATALOG example (the two Duolingo leaderboard examples come from an industry analysis, not Duolingo), and review the guide's output for each pattern once a key is set.
- Deploy to Vercel.

**Open questions:**
- Should an idle player see rank drops? Right now a player who never pays starts last and stays last, so `rank_drop` and `rival_overtake` only fire after you've climbed.
- With the 0.25 multiplier, a minimum payer reaches Sovereign by day 31. Is that what we want the Game to show?

---

## 2026-11-29 — Tifanie Ngo
**Did:** Received professors' feedback asking us not to launch Echelon to real users, not to run a study, and not to use a condescending concierge. Chose to combine two of their suggested directions: a simulation of the economy (the Lab) and a fully transparent inoculation game (the Game) with an AI Pattern Guide. Rewrote CLAUDE.md and PLAN.md for v2.
**Decided:** Remove Supabase, accounts, consent, event logging, invite reward, and the v1 concierge. Keep `lib/economy` unchanged as the rules for both parts. Simulated players are rule-based only; no language model plays a member. Pre-register Lab questions before running them. Commit in small steps from now on.
**Next:** Teardown commits (Builder A), CATALOG.md (research lead), PREREG.md predictions (Builders A + B), shared `lib/sim/types.ts` stub.
**Open questions:** Who is Builder A vs. B? Should we check with the professors before sharing the Game link outside class?

---

## 2026-11-21 — Claude Code session (for Matthew Park)
**Did:** Built the full v1 app on top of the economy core. Next.js 15 + Tailwind 4 app with landing, join (consent gate + 18+ checkbox), magic-link sign-in, Lounge (credits, dues countdown, dues form with live tier preview, daily check-in, concierge, invite link, activity), Members registry (higher-tier stats locked), member profiles (pay-to-unlock, connection requests), Connections, and Settings (delete account). Supabase migration `0001_init.sql` with all tables, RLS on every table, and `commit_economy_change`, an atomic function for every credit change. AI concierge on `claude-haiku-5-5` with tiered/neutral prompts, 10-a-day limit, cached daily greeting, and fallback lines. Daily cron route for missed deadlines. Added `docs/CONSENT.md` and `docs/RESEARCH.md` drafts and a README with setup steps.
**Decided:** All writes go through server code with the service role; users can only read their own rows. Economy changes use optimistic concurrency (profile `version`) so two clicks can't double-spend. Missed deadlines are applied lazily on load plus by the daily job. Added a `locked_profile_viewed` event (in RESEARCH.md). Deleting an account cascades to every row, including that member's events, then logs one anonymous `account_deleted`.
**Shared files touched:** `supabase/` (new migration and SQL tests), `lib/events/log.ts` (new), and Builder B's areas (`lib/social`, `lib/concierge`, profiles, connections, unlocks). Tifanie should review those.
**Checked:** `npm run lint` clean, `npm test` 45 passing, `npm run build` passes, migration + RLS tests pass on a scratch Postgres 17. Public pages screenshot-checked. Not yet run against a real Supabase project, so sign-in and the member pages are untested end to end.
**Next:** Create the Supabase project and Vercel deploy (README steps), then click through every flow with two test accounts. Research lead: rewrite `lib/concierge/prompts.ts` and `lib/consent.ts` (keep `docs/CONSENT.md` in sync). Admin view and analysis notebook still to do.
**Open questions:** Human Subjects review answer from the professor (blocks the Nov 29 launch). CLAUDE.md says `docs/LOG.md`, but the log is still root `LOG.md`.

---

## 2026-11-15 — Claude Code session (for Matthew Park)
**Did:** Added the economy core in `lib/economy` (constants, tiers, unlock cost, credits and check-ins, dues and streaks) as pure functions, with 28 Vitest tests written against the CLAUDE.md game rules. Added `package.json` (Vitest + TypeScript, `npm test` and `npm run lint`), `tsconfig.json`, and `.gitignore`. Did not scaffold Next.js yet.
**Decided:** Dues windows are integer day numbers, and a payment is only accepted inside the open cycle window. This stops paying ahead for several cycles at once. A missed cycle resets streak and total, and tier is recalculated on every payment and reset.
**Next:** Next.js scaffold and Vercel hello-world (Week 0), then the Supabase schema with RLS for `profiles`, `credits_ledger`, `dues_payments`, and `events`. Convert Pacific-time dates to the day-number convention in one helper before wiring up the database.
**Open questions:** Human Subjects review (still unanswered, PLAN.md Week 0). `docs/` folder does not exist yet, although CLAUDE.md points to `docs/LOG.md`; this entry lives in root `LOG.md` for now. Should a missed deadline reset the whole streak, or only the cycle? Current code resets the whole streak, as CLAUDE.md says.

---

## 2026-11-15 — Tifanie Ngo (TCSS 490), Matthew Park (TCSS 490), UW Alum
**Did:** Settled on the Echelon concept, team roles, and v1 scope. Wrote CLAUDE.md and PLAN.md.
**Decided:** Credits instead of real money for v1. 3-day dues cycles. AI concierge with a tiered vs. neutral experiment condition. 24-hour boosts and free trials cut from v1.
**Next:** Create repo, deploy hello-world, ask professor about Human Subjects review.
**Open questions:** Does a class project like this need review? Final tier names?
