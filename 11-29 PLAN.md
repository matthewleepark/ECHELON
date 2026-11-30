# Echelon v2 — Project Plan (Lab + Game)

**Today:** Sunday, Nov 29 · **Show and tell:** Monday, Dec 7 · **Due:** Sunday, Dec 13, 11:59 PM

Eight days to show and tell. The plan is built so that **something complete exists every two days**, and anything not done by Saturday Dec 5 gets cut, not rushed.

---

## Day 0 — Sun Nov 29: Agree, then tear down

**Everyone (30-minute call)**
- Agree on this plan and the new CLAUDE.md. Assign names to Builder A / Builder B.
- Agree on the one shared interface both builders depend on, and commit it as a stub today:
  ```ts
  // lib/sim/types.ts
  type Action = { kind: "pay"; amount: number } | { kind: "skip" } | { kind: "unlock"; gaps: number };
  type Strategy = (account: Account, day: number, rng: Rng) => Action;
  ```

**Builder A — teardown (one commit per step)**
1. Remove Supabase: `supabase/`, `lib/supabase`, `lib/data`, `middleware.ts`, auth routes and pages (`login`, `signup`, `check-email`, `auth/callback`)
2. Remove research pieces: `lib/events`, `lib/consent.ts`, `docs/CONSENT.md`, `docs/RESEARCH.md`, cron route + `vercel.json` schedule
3. Remove the v1 concierge (`lib/concierge`) and its tests
4. Remove the invite reward from `lib/economy` and its tests
5. Confirm `npm test` and `npm run build` still pass with `lib/economy` intact

**Research lead**
- Start `docs/CATALOG.md`: for each of the 7 patterns, 1–3 real apps that use it, with a source link

**Builder B**
- Draft `docs/PREREG.md` with Builder A (see "Pre-registered questions" below). Write down what you *expect* before any code runs.

---

## Days 1–2 — Mon Nov 30 to Tue Dec 1: The engines

**Builder A — Lab engine**
- `lib/sim/rng.ts` (seeded), `strategies.ts` (all 7), `runner.ts`, `metrics.ts`
- Tests: determinism (same seed → same result), each strategy's behavior, Gini on known inputs
- `scripts/run-prereg.ts` prints results for the default rules

**Builder B — Game engine**
- `lib/game`: 30-day turn loop, player actions (check in, pay dues, unlock, next day), 25 rivals using Lab strategies (stub strategies until A's land)
- `lib/game/pressures.ts`: the 7 triggers, each emitting a `patternId`
- Tests: each trigger fires on the right event

**Research lead**
- Finish CATALOG.md; write `content/patterns.ts` (name, one-line label, plain explanation, real-world examples)

**Checkpoint Tue night:** sim prints numbers, game runs in tests. Both merged to main.

---

## Days 3–4 — Wed Dec 2 to Thu Dec 3: The screens

**Builder A — Lab UI**
- `/lab`: parameter controls (multiplier, cycle length, minimum dues, population mix, seed), Run button, charts: tier distribution over time, Gini over time, streak survival curve, days-to-Sovereign by strategy

**Builder B — Game UI + Pattern Guide**
- `/game`: reuse v1's TierBadge, Countdown, DuesForm, and Lounge layout; leaderboard with rivals; pattern labels attached to every pressure
- `app/api/guide` + `lib/guide/prompt.ts`, rate limit, cache, fallback to pattern card text
- "Why does this work?" button on each label

**Research lead**
- Review the guide's output for every pattern at every tier: accurate, neutral, no invented facts. Report anything off.

**Checkpoint Thu night:** both pages work locally end to end. **Deploy to Vercel** (no database to configure now, just `ANTHROPIC_API_KEY`).

---

## Day 5 — Fri Dec 4: Debrief + findings

**Builder A** — run the pre-registered experiments with `scripts/run-prereg.ts`; save results JSON; build `/findings` with expected vs. actual for each question
**Builder B** — end-of-game debrief screen; landing page linking Game, Lab, and Findings
**Research lead** — playtest the full game as a first-time player; write up confusing moments

---

## Day 6 — Sat Dec 5: Fix and cut

- Fix playtest issues. Anything not working by tonight goes on the cut list below.
- Write `docs/FINDINGS.md` (short: question, expectation, result, one chart each)

## Day 7 — Sun Dec 6: Freeze and rehearse

- Feature freeze at noon. Rehearse the demo twice.
- **Demo outline (5–7 min):** (1) the pivot and why, in one sentence; (2) play 5 days of the Game live, showing two labeled pressures and one Guide explanation; (3) the Lab: change the multiplier from 0.25 to 0 and show inequality drop; (4) one surprising finding; (5) what you learned building with agents.

## Mon Dec 7 — Show and tell

---

## Dec 8–13 — Finish

- Address feedback from show and tell
- Stretch features if time allows (below)
- Clean up README for v2
- Each enrolled member updates their portfolio card (title, live link, short reflection) and submits on Canvas by **Sun Dec 13, 11:59 PM**

---

## Pre-registered questions (draft for docs/PREREG.md)

Fixed settings: 1,000 simulated players, 90 days, seeds 1–20, default rules unless noted. Population: equal mix of the 7 strategies.

1. **Does status concentrate?** Gini coefficient of status score at day 90, and share held by the top 10%.
2. **How fast do streaks die?** Median streak length for `forgetful(0.1)`, `forgetful(0.25)`; overall streak survival curve.
3. **Does the 0.25 multiplier run away?** Compare Gini and top-10% share at multiplier 0, 0.1, 0.25, 0.5.
4. **Does paying more beat paying reliably?** Days-to-Sovereign for `maxPayer` vs. `minimumPayer`, and how often each loses Sovereign.
5. **What does one reset cost?** Average status score lost per reset, by tier at time of reset.

Write your predictions for each before running. Being wrong is a fine result to present.

## Cut list (cut in this order if behind)

1. `/api/explain` (AI summary of Lab runs)
2. Population-mix controls in the Lab (keep fixed equal mix)
3. Resume-game via localStorage
4. Pattern Guide caching (keep rate limit and fallback)
5. Two of the seven pressure patterns (keep countdown, streak_loss_warning, rank_drop, locked_profile, almost_next_tier)

**Never cut:** labels on every pressure, the fallback text, determinism tests, the pre-registered questions.

## Stretch (only after Dec 7)

- `/api/explain`: AI writes a plain-language summary of a Lab run from the computed numbers only
- "Compare to real apps" panel in the debrief using CATALOG.md
- Let players replay with a modified rule (e.g. no multiplier) and feel the difference
