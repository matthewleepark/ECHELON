# Echelon

A status club, taken apart. TCSS 490 Artifact 5 (The Moonshot), UW Tacoma, Autumn 2026.

Echelon is a status economy: play credits buy dues, dues keep a streak, and the streak multiplies your status from Commoner up to Sovereign. Higher-tier profiles cost credits to see. v2 turns that economy into two things:

- **The Game** (`/game`): a 30-day, single-player run against 25 rule-based rivals. Every pressure tactic is labeled the moment it appears (countdowns, streak-loss warnings, rank drops, rival overtakes, locked profiles, "almost there" nudges, public resets), and an AI **Pattern Guide** explains why each one works. A debrief at the end shows what was used on you, what you did on the days each tactic appeared, what would have happened if you'd followed a fixed rule, and how your run compares with the Lab's strategies. `/game?seed=7` always plays the same game (handy for demos), and `&rules=fairer` or `&rules=no-multiplier` replays it with changed rules.
- **The Lab** (`/lab`): the same rules run on up to thousands of simulated players following fixed strategies. Change the multiplier, cycle length, or minimum dues, or try a "fairer club" (halve streaks instead of wiping them, streak freezes, a dues cap), and see what happens to inequality, streak survival, and time to Sovereign. Set "Seeds to average" above 1 for min–max bands across seeds. Simulations run in a Web Worker. Settings live in the URL, so runs can be shared, and "Explain this run" writes a plain-language summary from the numbers.
- **Spot it first:** `/game?spot=1` hides each pressure's label until you name the tactic.
- **Presentation mode** (`/present`): demo slides with speaker notes (N) and live demo links.
- **Replay with tactics hidden:** after a game, replay the same seed with no pressure shown and compare what you spent.
- **Methods** (`/methods`) explains the bots, assumptions and tests; **Findings** shows exploratory results (from `npm run exploratory`) separately from five open questions for future testing.
- **Compare runs:** pin a Lab run as A, change the settings, and see both runs side by side with what changed.
- **Design explorer** (`/explore`): sweeps 24 rule designs (6 multipliers × 4 ways of handling a miss) across several seeds in a background Web Worker, plots fairness (Gini) against dues collected, and highlights the best trade-offs (the Pareto front).
- **Responsive population and tactic test** (exploratory): an optional population that adds a `climber` and a `nudgeable` player who react to the rules and to pressure tactics. `/explore` estimates what each tactic is worth in the model by removing one at a time. Lab, sweep and tactic results download as CSV. An assumption test reruns the tactic test with each modeled reaction rate set lower and higher, and says which conclusions hold under all of them.
- **Quiz** (`/quiz`): 13 real-app examples (each with a source); pick which tactic each one is.
- **Findings** (`/findings`): five open questions in [docs/PREREG.md](docs/PREREG.md), each with a hypothesis for future testing, plus the exploratory results.

No accounts, no database, no tracking. The game lives in your browser. See [CLAUDE.md](CLAUDE.md) for the rules we work by and [PLAN.md](PLAN.md) for the schedule.

## Stack

Next.js 15 (App Router, TypeScript, Tailwind 4) · Recharts · Anthropic API (`claude-haiku-5-5`, Pattern Guide and Lab summaries) · Vitest · Vercel

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

Optional: copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY` to turn on the AI Pattern Guide. Without it, "Why does this work?" shows the pattern card's written explanation, and everything else works the same.

## Check it

```bash
npm run lint && npm test && npm run build
```

## Future experiments (not yet run)

```bash
npm run prereg -- --smoke   # tiny settings, prints only (safe any time)
npm run prereg              # the real run: 1,000 players x 90 days x 20 seeds -> docs/results/prereg.json
```

Before a real run, review the hypotheses in `docs/PREREG.md` and commit any final predictions. `/findings` reads `docs/results/prereg.json` at build time.

## Where things are

| Path | What |
|---|---|
| `lib/economy` | The game rules (pure functions). `rules.ts` lets the Lab pass different parameters; `constants.ts` is the default set the Game uses. |
| `lib/sim` | Lab engine: seeded RNG, the 7 strategies, the runner, and metrics (Gini, top-10% share, survival, days to Sovereign, cost of a reset). |
| `lib/game` | Game loop, rivals, the 7 pressure triggers, and the debrief. |
| `lib/sim/sweep.ts`, `many.ts`, `worker.ts` | Design sweep + Pareto front, multi-seed bands, and the Web Worker that runs them. |
| `lib/explain` + `app/api/explain` | Lab run summary: numbers-only request allowlist, rate limit, cache, and a template fallback. |
| `lib/quiz` | Builds the quiz from the pattern cards. |
| `lib/guide` + `app/api/guide` | Pattern Guide prompt, request validation, rate limit (30 per 10 min per IP), cache, and fallback text. |
| `content/patterns.ts` | Pattern cards. Real-world examples come only from `docs/CATALOG.md`, which has a source for each. |
| `scripts/run-prereg.ts` | Runs the pre-registered questions. |

## Deploy (Vercel)

Import the repo in Vercel. There's no database to set up. Add `ANTHROPIC_API_KEY` under Environment Variables if you want the AI guide.
