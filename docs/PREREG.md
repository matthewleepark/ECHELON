# Lab questions for future testing

**Status: Not yet run. These are open questions for a future version of Echelon.** Each question has a hypothesis: what we think a full run would show, based on how the rules are built. They are starting points for future updates, not results, and the team may revise them before any real run.

We drafted the questions and exact settings early, then spent our time on the Game, the Lab and the exploratory tests instead of running them. Because we have since seen the Lab and the exploratory results, the hypotheses below are not true pre-registered predictions. A future run should treat them as hypotheses to test, lock in any final predictions first, and then freeze the questions and settings; if something must change after that, add a dated note at the bottom explaining why.

## Fixed settings

| Setting | Value |
|---|---|
| Players | 1,000 simulated, rule-based (no language model plays) |
| Days | 90 |
| Seeds | 1–20 (each result is reported as the mean, with the min and max across seeds) |
| Rules | Default rules from `lib/economy/constants.ts` unless a question says otherwise |
| Population | Equal mix of the 7 strategies (`equalMix` in `lib/sim/runner.ts`). The `forgetful` share is split in half between `forgetful(0.1)` and `forgetful(0.25)` so Q2 can compare them. `quitter` misses with p = 0.1 until its first reset. |
| Daily check-in | Every simulated player checks in every day (+10 credits) |
| Command | `npm run prereg`, which writes `docs/results/prereg.json` |

Strategy definitions are in `lib/sim/strategies.ts` (see `STRATEGY_INFO`).

## Questions

### Q1. Does status concentrate?
**Measure:** Gini coefficient of status score at day 90, and the share of all status held by the top 10% of players.
**Hypothesis (for future testing):** Status will be highly concentrated. Because one missed cycle wipes a player's whole score, the few strategies that never miss should end up holding most of the status, with the top 10% holding far more than a tenth of it.

### Q2. How fast do streaks die?
**Measure:** Median length (in cycles) of streaks that ended in a reset, for `forgetful(0.1)` and `forgetful(0.25)`; the share of each group that has never lost a streak at day 30 and day 90 (streak survival curve).
**Hypothesis (for future testing):** Streaks will die quickly, and the risk compounds. Most forgetful players should lose at least one streak by day 30 and almost none should keep their first streak to day 90, with the 25% group losing streaks much sooner than the 10% group.

### Q3. Does the 0.25 multiplier run away?
**Measure:** Gini and top-10% share at day 90 with the streak multiplier set to 0, 0.1, 0.25, and 0.5 (everything else default).
**Hypothesis (for future testing):** Inequality will rise as the multiplier rises. Because the multiplier rewards players who already have long streaks, each step up should widen the gap between reliable and unreliable players, and the jump from 0.25 to 0.5 should be the largest.

### Q4. Does paying more beat paying reliably?
**Measure:** Median day each group first reaches Sovereign, the share that ever reaches it, and how often each group loses Sovereign, for `maxPayer` vs. `minimumPayer`.
**Hypothesis (for future testing):** Paying more will reach Sovereign sooner, but reliability matters more. Max payers should get there first, yet since neither group ever misses a cycle, neither should lose Sovereign once they have it. Never missing, not spending more, is what keeps status.

### Q5. What does one reset cost?
**Measure:** Average status score lost per reset, grouped by the tier the player was in when it reset.
**Hypothesis (for future testing):** A reset will cost more the higher a player has climbed. A Sovereign should lose hundreds of points in one miss while a Commoner loses very little, so the rules punish a miss hardest for the most committed players. That is the loss-aversion pressure real streak apps rely on.

## Before a future run

- [ ] Team has reviewed and, if needed, revised the hypotheses above
- [ ] Final predictions committed before the run (commit hash: ______)
- [ ] `npm run prereg` run and `docs/results/prereg.json` committed

## Notes and changes

- 2026-12-02: Draft written with Claude Code from PLAN.md. Settings above are the PLAN.md settings plus two choices the team should confirm before running: how the `forgetful` share is split, and that `quitter` uses p = 0.1. Only smoke runs (70 players, 30 days, 2 seeds, nothing saved) have been run so far, to check the script works.
- 2026-12-16: Replaced the empty "Our prediction" lines with hypotheses for future testing (drafted with Claude, to be reviewed by the team). They were written after we had seen the Lab and the exploratory results, so they are labeled as hypotheses, not pre-registered predictions. Nothing here has been run.
