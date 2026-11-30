## 2026-11-29 — Team
**Did:** Received professors' feedback asking us not to launch Echelon to real users, not to run a study, and not to use a condescending concierge. Chose to combine two of their suggested directions: a simulation of the economy (the Lab) and a fully transparent inoculation game (the Game) with an AI Pattern Guide. Rewrote CLAUDE.md and PLAN.md for v2.
**Decided:** Remove Supabase, accounts, consent, event logging, invite reward, and the v1 concierge. Keep `lib/economy` unchanged as the rules for both parts. Simulated players are rule-based only; no language model plays a member. Pre-register Lab questions before running them. Commit in small steps from now on.
**Next:** Teardown commits (Builder A), CATALOG.md (research lead), PREREG.md predictions (Builders A + B), shared `lib/sim/types.ts` stub.
**Open questions:** Who is Builder A vs. B? Should we check with the professors before sharing the Game link outside class?
