# CLAUDE.md — Echelon (v2: Lab + Game)

Standing instructions for Claude Code. Read this at the start of every session, then read the newest entries in `LOG.md` to see where we left off.

## What Echelon is now

Echelon is a TCSS 490 moonshot (Artifact 5, UW Tacoma, Autumn 2026) with two parts built on one set of game rules:

1. **The Lab** — a simulation that studies Echelon's status economy as math. Rule-based simulated players follow fixed strategies or random choices, and we measure what the rules do: whether status concentrates, how fast streaks die, and whether the streak multiplier runs away.
2. **The Game** — a single-player, fully transparent version of Echelon that labels every pressure tactic as it happens ("this countdown is designed to make you pay"), so players learn to spot the same patterns in real apps. An AI **Pattern Guide** explains each tactic in plain language.

**Why the change:** v1 was a social experiment on real users. Our professors asked us not to launch it, not to run a study, and not to use a condescending concierge. v2 keeps the economy code and most of the UI and points them at teaching and analysis instead. See `LOG.md`, 2026-11-29.

## Hard rules (never break these)

- **No real users are studied.** No accounts, no sign-up, no recruiting, no surveys, no analytics, no event logging. The Game is something anyone can play; it records nothing about them.
- **No player data leaves the browser except what the Pattern Guide needs.** Game state lives in memory (optionally `localStorage` for "resume game", wrapped in try/catch). Calls to the guide send structured game context only (pattern ID, tier, streak, day number), never free text typed by the player, never identifiers. The server never logs request bodies.
- **Simulated players are rule-based only.** Rivals and Lab players are driven by the strategies in `lib/sim/strategies.ts` (fixed rules + seeded randomness). **A language model must never play, speak as, or make decisions for a member.** This is a direct instruction from our professors.
- **The AI never pressures anyone.** The Pattern Guide is honest, neutral, and educational. It never urges the player to pay, never mocks or praises them by tier, and never comments on personal traits. It explains the tactic, not the person.
- **Every pressure is labeled.** If a feature in the Game applies pressure (countdown, loss warning, rank drop, lock, "almost there" nudge), it must show its pattern label at the moment it appears. No unlabeled pressure, ever.
- **Secrets stay server-side.** `ANTHROPIC_API_KEY` is only read in `app/api/*` route code. Never import it into client components. Never commit `.env*`.
- **Claims about real apps must be sourced.** Real-world examples in `content/patterns.ts` come from `docs/CATALOG.md`, which lists a source for each one.

## Stack

- **Next.js** (App Router, TypeScript, Tailwind) on **Vercel**
- **No database.** Supabase has been removed.
- **Anthropic API**, model `claude-haiku-5-5`, called only from `app/api/guide` (and `app/api/explain` if built)
- **Charts:** Recharts in the Lab
- **Tests:** Vitest

## Repository layout

```
/app
  /page.tsx            Landing: what Echelon is, links to Game and Lab
  /game                The transparent single-player game
  /lab                 Interactive simulation + charts
  /findings            Open questions (with hypotheses) and exploratory results (static)
  /api/guide           Pattern Guide (server-only AI call)
  /api/explain         (stretch) AI plain-language summary of a Lab run
/components            UI (TierBadge, Countdown, DuesForm carry over from v1)
/lib/economy           Game rules — UNCHANGED pure functions from v1, still the source of truth
/lib/sim               Simulation engine: rng, strategies, runner, metrics
/lib/game              Game loop: turns, rivals, pressure triggers
/lib/guide             Guide prompt, pattern context builder, fallback text
/content/patterns.ts   Pattern cards: name, what it does, real-world examples
/scripts/run-prereg.ts Runs the pre-registered experiments and writes results JSON
/docs                  CATALOG.md, PREREG.md, FINDINGS.md, PROPOSAL.md (v1, kept for history)
```

## Game rules (unchanged from v1 — code in lib/economy must match)

- Start with 100 credits. Daily check-in: +10. Credits never go negative.
- Dues cycle: 3 days. Minimum dues: 20 credits; paying more is allowed.
- Paying inside the open cycle: streak +1. Missing the deadline: streak and dues total reset to 0.
- `status_score = total_dues_paid_this_streak * (1 + 0.25 * streak)`
- Tiers: Commoner 0–49 · Gentry 50–149 · Aristocrat 150–349 · Elite 350–749 · Sovereign 750+
- Viewing a higher-tier profile costs 30 credits per tier gap.
- **Removed in v2:** invite reward (no real users to invite).

The Lab may run these rules with **different parameters** (e.g. multiplier 0, 0.1, 0.5) for comparison. Do this by passing a `Rules` object into the sim, not by editing `constants.ts`. `constants.ts` stays the default rule set the Game uses.

## The Lab

**Strategies** (`lib/sim/strategies.ts`) — each is a pure function `(account, day, rng) => Action`:
- `minimumPayer` — always pays exactly 20 on the first day of the window
- `maxPayer` — pays everything it can afford each cycle
- `forgetful(p)` — like minimumPayer, but misses a cycle with probability p
- `lateRiser` — pays on the last possible day (tests deadline edge cases)
- `quitter` — stops paying permanently after its first reset
- `unlockHunter` — pays minimum dues, spends the rest unlocking higher tiers
- `random` — pays a random affordable amount or skips, uniformly

**Runner** (`lib/sim/runner.ts`) — `runSimulation({ rules, population, days, seed })` returns per-day snapshots. Must be deterministic: same seed, same result. Use the seeded RNG in `lib/sim/rng.ts`, never `Math.random()`.

**Metrics** (`lib/sim/metrics.ts`) — Gini coefficient of status score, share of total status held by the top 10%, tier distribution per day, streak survival curve, days-to-Sovereign by strategy, score lost per reset.

The Lab runs in the browser (it's pure TypeScript), so visitors can change parameters and rerun instantly.

## The Game

- One run is 30 in-game days, one click per day, so a full game takes about 10 minutes.
- The player shares a leaderboard with ~25 rivals driven by Lab strategies (with invented display names; no real people).
- **Pressure triggers** (`lib/game/pressures.ts`) fire on game events. Each has a `patternId` that maps to a card in `content/patterns.ts`:
  `countdown`, `streak_loss_warning`, `rank_drop`, `rival_overtake`, `locked_profile`, `almost_next_tier`, `reset_shame`
- When a pressure fires, the UI shows the pressure *and* its label, plus a "Why does this work?" button that asks the Pattern Guide.
- **End-of-game debrief:** which patterns appeared, how many credits went to dues and unlocks, and how the player's run compares to the Lab's strategies. Computed in the browser, never sent anywhere except as structured counts if the guide writes the summary.

## The Pattern Guide (AI)

- Server route `app/api/guide` takes `{ patternId, tier, streak, day, creditsSpentOnStatus? }` and returns 2–3 sentences.
- System prompt (`lib/guide/prompt.ts`): explain what the tactic is, why it works psychologically (e.g. loss aversion, social comparison, artificial scarcity), and one real-world example **taken only from the pattern card passed in** — never invent apps or statistics.
- Validate the request body; reject unknown `patternId`s.
- Rate limit by IP in memory (e.g. 30 calls per 10 minutes). Cache responses by `(patternId, tier bucket)`.
- If the API fails, the key is missing, or the limit is hit, show the pattern card's written explanation instead. The Game must work fully with no API key.

## Team and ownership

The team is Tifanie Ngo and Matthew Park, both in TCSS 490. Either of us can work in any area:

| Area | Files |
|---|---|
| Lab | `lib/sim`, `/lab`, `/findings`, `scripts/run-prereg.ts` |
| Game | `lib/game`, `/game`, Pattern Guide route + UI |
| Content | `content/patterns.ts`, `docs/CATALOG.md`, guide prompt wording, playtesting |

`lib/economy` and this file are shared; changes need a LOG entry.

## How to work in this repo

- Before coding, restate the task and list the files you plan to touch.
- **Commit small and often**, one working piece per commit, with a clear message. No more single giant commits.
- Sim and economy code: write the test first. Every sim test uses a fixed seed.
- The questions in `docs/PREREG.md` have not been run; their hypotheses are for future testing, written after seeing the Lab. Never present them as pre-registered predictions or as results. After a first real run, freeze the questions and settings; add a dated note for any change.
- Run `npm run lint && npm test && npm run build` before saying a task is done.
- **At the end of every session, append an entry to `LOG.md`**: date, who, what changed, what's next, open questions.
