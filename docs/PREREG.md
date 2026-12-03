# Pre-registered Lab questions

**Status: DRAFT. Predictions not filled in yet. Do not run `npm run prereg` (the real run) until every "Our prediction" line is filled in and this file is committed.**

We write down the questions, the exact settings, and what we expect *before* running the experiments. Being wrong is a fine result to present. After the first real run, the questions and settings below are frozen; if something must change, add a dated note at the bottom explaining why.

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
**Our prediction:** _(fill in before running: a number or a range for each, and why)_

### Q2. How fast do streaks die?
**Measure:** Median length (in cycles) of streaks that ended in a reset, for `forgetful(0.1)` and `forgetful(0.25)`; the share of each group that has never lost a streak at day 30 and day 90 (streak survival curve).
**Our prediction:** _(fill in before running)_

### Q3. Does the 0.25 multiplier run away?
**Measure:** Gini and top-10% share at day 90 with the streak multiplier set to 0, 0.1, 0.25, and 0.5 (everything else default).
**Our prediction:** _(fill in before running)_

### Q4. Does paying more beat paying reliably?
**Measure:** Median day each group first reaches Sovereign, the share that ever reaches it, and how often each group loses Sovereign, for `maxPayer` vs. `minimumPayer`.
**Our prediction:** _(fill in before running)_

### Q5. What does one reset cost?
**Measure:** Average status score lost per reset, grouped by the tier the player was in when it reset.
**Our prediction:** _(fill in before running)_

## Sign-off

- [ ] Builder A has written predictions
- [ ] Builder B has written predictions
- [ ] Committed before the first real run (commit hash: ______)

## Notes and changes

- 2026-12-02: Draft written with Claude Code from PLAN.md. Settings above are the PLAN.md settings plus two choices the team should confirm before running: how the `forgetful` share is split, and that `quitter` uses p = 0.1. Only smoke runs (70 players, 30 days, 2 seeds, nothing saved) have been run so far, to check the script works.
