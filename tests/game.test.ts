import { describe, it, expect } from "vitest";
import {
  newGame,
  checkIn,
  pay,
  openProfile,
  unlock,
  nextDay,
  leaderboard,
  GAME_DAYS,
  RIVAL_COUNT,
  type GameState,
} from "../lib/game/game";
import {
  countdownPressure,
  streakLossPressure,
  almostNextTierPressure,
  rankDropPressure,
  rivalOvertakePressure,
  resetShamePressure,
  lockedProfilePressure,
} from "../lib/game/pressures";
import { debrief } from "../lib/game/debrief";
import { newAccount, payDues } from "../lib/economy/dues";
import { PATTERNS, PATTERN_IDS } from "../content/patterns";

const SEED = 7;

function todays(state: GameState) {
  return state.pressures.filter((p) => p.day === state.day).map((p) => p.patternId);
}

describe("pressure triggers", () => {
  it("countdown fires when a new dues cycle opens", () => {
    expect(countdownPressure(newAccount(0), 1)?.patternId).toBe("countdown");
    expect(countdownPressure(newAccount(0), 2)).toBeNull();
  });

  it("streak_loss_warning fires on the last day only if there is a streak to lose", () => {
    const paid = payDues(newAccount(0), 20, 1); // streak 1, window days 4-6
    expect(streakLossPressure(paid, 6)?.patternId).toBe("streak_loss_warning");
    expect(streakLossPressure(paid, 5)).toBeNull();
    expect(streakLossPressure(newAccount(0), 3)).toBeNull(); // no streak yet
  });

  it("almost_next_tier fires when the minimum payment would reach the next tier", () => {
    const close = { ...payDues({ ...newAccount(0), credits: 200 }, 30, 1) }; // 30 * 1.25 = 37.5, Commoner
    expect(almostNextTierPressure(close, 4)?.patternId).toBe("almost_next_tier"); // 50 * 1.5 = 75 -> Gentry
    expect(almostNextTierPressure(newAccount(0), 1)).toBeNull(); // 20 * 1.25 = 25, still Commoner
    expect(almostNextTierPressure(close, 2)).toBeNull(); // window not open
  });

  it("rank_drop fires only when the rank number gets worse", () => {
    expect(rankDropPressure(3, 5, 26)?.patternId).toBe("rank_drop");
    expect(rankDropPressure(5, 3, 26)).toBeNull();
    expect(rankDropPressure(5, 5, 26)).toBeNull();
  });

  it("rival_overtake names a rival who was below you and is now above", () => {
    const p = rivalOvertakePressure(new Set(["a"]), [{ id: "a", name: "A" }, { id: "b", name: "Bel" }]);
    expect(p?.patternId).toBe("rival_overtake");
    expect(p?.message).toContain("Bel");
    expect(rivalOvertakePressure(new Set(["a"]), [{ id: "a", name: "A" }])).toBeNull();
  });

  it("reset_shame fires when a streak is lost", () => {
    expect(resetShamePressure({ streak: 3, tier: "Gentry" }, { streak: 0, tier: "Commoner" })?.patternId).toBe(
      "reset_shame",
    );
    expect(resetShamePressure({ streak: 0, tier: "Commoner" }, { streak: 0, tier: "Commoner" })).toBeNull();
  });

  it("locked_profile fires for a higher tier and shows the price", () => {
    const p = lockedProfilePressure("Commoner", "Elite", "Vex");
    expect(p?.patternId).toBe("locked_profile");
    expect(p?.message).toContain("90");
    expect(lockedProfilePressure("Elite", "Gentry", "Vex")).toBeNull();
  });

  it("every pattern the Game can fire has a card with a label", () => {
    for (const id of PATTERN_IDS) expect(PATTERNS[id].label.length).toBeGreaterThan(10);
  });
});

describe("game loop", () => {
  it("starts on day 1 with 25 rule-based rivals and an open cycle", () => {
    const g = newGame(SEED);
    expect(g.day).toBe(1);
    expect(g.rivals).toHaveLength(RIVAL_COUNT);
    expect(g.player.credits).toBe(100);
    expect(todays(g)).toContain("countdown");
  });

  it("is deterministic for a seed", () => {
    const run = () => nextDay(nextDay(nextDay(newGame(SEED))));
    expect(run()).toEqual(run());
  });

  it("allows one check-in per day", () => {
    const g = checkIn(newGame(SEED));
    expect(g.player.credits).toBe(110);
    expect(checkIn(g).player.credits).toBe(110);
    expect(checkIn(nextDay(g)).player.credits).toBe(120);
  });

  it("paying dues extends the streak and records the spend; bad payments return an error", () => {
    const g = pay(newGame(SEED), 20);
    expect(g.player.streak).toBe(1);
    expect(g.player.spentOnDues).toBe(20);
    expect(pay(g, 20).error).toMatch(/open cycle/);
    expect(pay(newGame(SEED), 5).error).toMatch(/Minimum/);
  });

  it("missing a deadline fires reset_shame on the next day", () => {
    let g = pay(newGame(SEED), 20); // streak 1, next window days 4-6
    for (let d = 0; d < 6; d++) g = nextDay(g); // day 7, missed
    expect(g.player.streak).toBe(0);
    expect(g.pressures.some((p) => p.patternId === "reset_shame" && p.day === 7)).toBe(true);
    expect(g.pressures.some((p) => p.patternId === "streak_loss_warning" && p.day === 6)).toBe(true);
  });

  it("opening a higher-tier profile fires locked_profile; unlocking it costs credits", () => {
    let g = newGame(SEED);
    for (let d = 0; d < 9; d++) g = nextDay(g); // rivals climb, player stays Commoner
    const top = leaderboard(g).find((e) => !e.isPlayer && e.tier !== "Commoner")!;
    expect(top).toBeDefined();
    const opened = openProfile(g, top.id);
    expect(opened.pressures.at(-1)!.patternId).toBe("locked_profile");
    const rich = { ...opened, player: { ...opened.player, credits: 500 } };
    const after = unlock(rich, top.id);
    expect(after.player.unlocked).toContain(top.id);
    expect(after.player.spentOnUnlocks).toBeGreaterThan(0);
    expect(after.player.credits).toBe(500 - after.player.spentOnUnlocks);
  });

  it("ranks fall and rivals overtake a player who pays once and then stops", () => {
    let g = pay(newGame(SEED), 100); // near the top on day 1
    g = nextDay(g);
    expect(g.rank).toBeLessThanOrEqual(5);
    for (let d = 0; d < 10; d++) g = nextDay(g);
    const fired = new Set(g.pressures.map((p) => p.patternId));
    expect(fired.has("rank_drop")).toBe(true);
    expect(fired.has("rival_overtake")).toBe(true);
  });

  it("ends after day 30 and builds a debrief", () => {
    let g = newGame(SEED);
    for (let d = 0; d < GAME_DAYS; d++) g = nextDay(checkIn(g));
    expect(g.finished).toBe(true);
    expect(nextDay(g)).toBe(g);
    const d = debrief(g);
    expect(d.patternCounts.countdown).toBeGreaterThan(0);
    expect(d.spentOnDues).toBe(0);
    expect(d.comparison.length).toBeGreaterThanOrEqual(7);
    expect(d.rank).toBeGreaterThanOrEqual(1);
  });
});

describe("debrief extras", () => {
  it("logs player actions by day", () => {
    const g = pay(checkIn(newGame(SEED)), 20);
    expect(g.actions).toEqual([
      { day: 1, kind: "checkin", amount: 10 },
      { day: 1, kind: "pay", amount: 20 },
    ]);
    expect(pay(g, 20).actions).toHaveLength(2); // a rejected payment is not logged
  });

  it("counts how often the player paid on the same day a tactic fired", () => {
    let g = newGame(SEED); // countdown fires on day 1
    g = pay(g, 20);
    for (let d = 0; d < 3; d++) g = nextDay(g); // day 4: new cycle opens, countdown again, no payment
    for (let d = 0; d < GAME_DAYS; d++) g = nextDay(g);
    const r = debrief(g).reactions.find((x) => x.patternId === "countdown")!;
    expect(r.days).toBeGreaterThanOrEqual(2);
    expect(r.paidSameDay).toBe(1);
  });

  it("what-if replays the same 30 days with a fixed rule", () => {
    let g = newGame(SEED);
    for (let d = 0; d < GAME_DAYS; d++) g = nextDay(g);
    const d = debrief(g);
    const minimum = d.whatIf.find((w) => w.strategy === "minimumPayer")!;
    expect(minimum.score).toBe(700); // 20 x 10 cycles x (1 + 0.25 x 10)
    expect(minimum.tier).toBe("Elite");
    expect(minimum.rank).toBeGreaterThanOrEqual(1);
    expect(minimum.rank).toBeLessThanOrEqual(26);
  });
});

describe("game rule variants", () => {
  it("defaults to the standard rules", () => {
    expect(newGame(SEED).variant).toBe("standard");
  });

  it("no-multiplier: score is just dues paid", () => {
    let g = newGame(SEED, "no-multiplier");
    for (let d = 0; d < GAME_DAYS; d++) g = nextDay(g);
    expect(debrief(g).whatIf.find((w) => w.strategy === "minimumPayer")!.score).toBe(200);
  });

  it("fairer: a streak freeze covers the first miss, and dues are capped at 60", () => {
    let g = newGame(SEED, "fairer");
    expect(pay(g, 61).error).toMatch(/Maximum/);
    g = pay(g, 60); // streak 1, next window days 4-6
    for (let d = 0; d < 6; d++) g = nextDay(g); // day 7: missed, freeze used
    expect(g.player.streak).toBe(1);
    expect(g.pressures.some((p) => p.patternId === "reset_shame")).toBe(false);
  });

  it("the same seed with a different variant keeps the same rival names", () => {
    expect(newGame(SEED, "fairer").rivals.map((r) => r.name)).toEqual(newGame(SEED).rivals.map((r) => r.name));
  });
});
