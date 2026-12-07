// The Game: a 30-day, single-player run against 25 rule-based rivals.
// Every function is pure: it takes a GameState and returns a new one. Nothing here
// talks to a server; the state lives in the browser.

import type { PatternId } from "@/content/patterns";
import { applyCredits, InsufficientCredits } from "../economy/credits";
import { DuesError, newAccount, payDues, resolveMissedCycle } from "../economy/dues";
import { DEFAULT_RULES } from "../economy/rules";
import { statusScore, type Tier } from "../economy/tiers";
import { unlockCost } from "../economy/unlocks";
import { createRng, deriveSeed } from "../sim/rng";
import { DEFAULT_MIX } from "../sim/runner";
import { makeStrategy, strategyLabel } from "../sim/strategies";
import type { SimAccount, StrategySpec } from "../sim/types";
import {
  almostNextTierPressure,
  countdownPressure,
  lockedProfilePressure,
  rankDropPressure,
  resetShamePressure,
  rivalOvertakePressure,
  streakLossPressure,
  type Pressure,
} from "./pressures";
import { RIVAL_NAMES } from "./names";

export const GAME_DAYS = 30;
export const RIVAL_COUNT = 25;
export const PLAYER_ID = "you";
const rules = DEFAULT_RULES; // The Game always uses the default rules in constants.ts.

export type Player = SimAccount & {
  checkedInDay: number | null;
  spentOnDues: number;
  spentOnUnlocks: number;
  unlocked: string[];
};

export type Rival = { id: string; name: string; spec: StrategySpec; strategy: string; account: SimAccount };

export type PressureEvent = Pressure & { id: number; day: number; rivalId?: string };

// What the player did, by day. Kept in the browser only; used by the debrief.
export type PlayerAction = { day: number; kind: "checkin" | "pay" | "unlock"; amount: number };

export type GameState = {
  seed: number;
  day: number;
  finished: boolean;
  player: Player;
  rivals: Rival[];
  rank: number;
  pressures: PressureEvent[];
  history: { day: number; rank: number; score: number }[];
  actions: PlayerAction[];
  error: string | null;
};

export type LeaderboardEntry = {
  id: string;
  name: string;
  score: number;
  tier: Tier;
  streak: number;
  isPlayer: boolean;
};

export function scoreOf(a: SimAccount): number {
  return statusScore(a.totalDuesThisStreak, a.streak, rules);
}

// Highest score first. On a tie, rivals are listed above the player (as many apps do).
export function leaderboard(state: GameState): LeaderboardEntry[] {
  const entries: LeaderboardEntry[] = state.rivals.map((r) => ({
    id: r.id,
    name: r.name,
    score: scoreOf(r.account),
    tier: r.account.tier,
    streak: r.account.streak,
    isPlayer: false,
  }));
  entries.push({
    id: PLAYER_ID,
    name: "You",
    score: scoreOf(state.player),
    tier: state.player.tier,
    streak: state.player.streak,
    isPlayer: true,
  });
  return entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.score - a.e.score || Number(a.e.isPlayer) - Number(b.e.isPlayer) || a.i - b.i)
    .map(({ e }) => e);
}

function playerRank(board: LeaderboardEntry[]): number {
  return board.findIndex((e) => e.isPlayer) + 1;
}

function above(board: LeaderboardEntry[]): LeaderboardEntry[] {
  return board.slice(0, playerRank(board) - 1);
}

function addPressures(state: GameState, list: (Pressure | null)[], rivalId?: string): GameState {
  const fresh = list.filter((p): p is Pressure => p !== null);
  if (fresh.length === 0) return state;
  let id = state.pressures.length;
  return {
    ...state,
    pressures: [
      ...state.pressures,
      ...fresh.map((p) => ({ ...p, id: id++, day: state.day, ...(rivalId ? { rivalId } : {}) })),
    ],
  };
}

// One rival's day: missed deadline, check-in, then its strategy's action.
function rivalDay(rival: Rival, index: number, day: number, seed: number): Rival {
  const before = rival.account;
  let a: SimAccount = { ...resolveMissedCycle(before, day, rules), resets: before.resets };
  if (a.streak === 0 && before.streak > 0) a.resets += 1;
  a = { ...a, credits: applyCredits(a.credits, rules.checkinReward) };
  const action = makeStrategy(rival.spec, rules)(a, day, createRng(deriveSeed(seed, index, day)));
  try {
    if (action.kind === "pay") a = { ...payDues(a, action.amount, day, rules), resets: a.resets };
    if (action.kind === "unlock") a = { ...a, credits: applyCredits(a.credits, -action.gaps * rules.unlockCostPerGap) };
  } catch (e) {
    if (!(e instanceof DuesError || e instanceof InsufficientCredits)) throw e;
  }
  return { ...rival, account: a };
}

// Moves the game into `day`: the player's missed deadline (if any), the rivals' turns,
// then every pressure that day's changes trigger.
function startDay(state: GameState, day: number): GameState {
  const boardBefore = leaderboard(state);
  const aboveBefore = new Set(above(boardBefore).map((e) => e.id));

  const before = state.player;
  let player: Player = { ...before, ...resolveMissedCycle(before, day, rules) };
  const reset = resetShamePressure(before, player);
  if (reset) player = { ...player, resets: player.resets + 1 };

  const rivals = state.rivals.map((r, i) => rivalDay(r, i, day, state.seed));
  let next: GameState = { ...state, day, player, rivals, error: null };

  const board = leaderboard(next);
  const rank = playerRank(board);
  next = addPressures(next, [
    reset,
    countdownPressure(player, day, rules),
    streakLossPressure(player, day, rules),
    almostNextTierPressure(player, day, rules),
    day > 1 ? rankDropPressure(state.rank, rank, board.length) : null,
    day > 1 ? rivalOvertakePressure(aboveBefore, above(board)) : null,
  ]);
  return { ...next, rank, history: [...next.history, { day, rank, score: scoreOf(player) }] };
}

export function newGame(seed: number): GameState {
  const rivals: Rival[] = Array.from({ length: RIVAL_COUNT }, (_, i) => {
    const spec = DEFAULT_MIX[i % DEFAULT_MIX.length];
    return {
      id: `r${i}`,
      name: RIVAL_NAMES[i % RIVAL_NAMES.length],
      spec,
      strategy: strategyLabel(spec),
      account: { ...newAccount(0, rules), resets: 0 },
    };
  });
  const start: GameState = {
    seed,
    day: 0,
    finished: false,
    player: { ...newAccount(0, rules), resets: 0, checkedInDay: null, spentOnDues: 0, spentOnUnlocks: 0, unlocked: [] },
    rivals,
    rank: RIVAL_COUNT + 1,
    pressures: [],
    history: [],
    actions: [],
    error: null,
  };
  return startDay(start, 1);
}

export function checkIn(state: GameState): GameState {
  if (state.finished || state.player.checkedInDay === state.day) return state;
  return {
    ...state,
    error: null,
    player: {
      ...state.player,
      credits: applyCredits(state.player.credits, rules.checkinReward),
      checkedInDay: state.day,
    },
    actions: [...state.actions, { day: state.day, kind: "checkin", amount: rules.checkinReward }],
  };
}

export function pay(state: GameState, amount: number): GameState {
  if (state.finished) return state;
  try {
    const paid = payDues(state.player, Math.floor(amount), state.day, rules);
    return {
      ...state,
      error: null,
      player: { ...state.player, ...paid, spentOnDues: state.player.spentOnDues + Math.floor(amount) },
      actions: [...state.actions, { day: state.day, kind: "pay", amount: Math.floor(amount) }],
    };
  } catch (e) {
    if (e instanceof DuesError || e instanceof InsufficientCredits) return { ...state, error: e.message };
    throw e;
  }
}

export function isLocked(state: GameState, rivalId: string): boolean {
  const rival = state.rivals.find((r) => r.id === rivalId);
  if (!rival || state.player.unlocked.includes(rivalId)) return false;
  return unlockCost(state.player.tier, rival.account.tier, rules) > 0;
}

// The player tried to open a rival's profile. A locked one fires locked_profile (once per rival per day).
export function openProfile(state: GameState, rivalId: string): GameState {
  const rival = state.rivals.find((r) => r.id === rivalId);
  if (!rival || !isLocked(state, rivalId)) return state;
  const already = state.pressures.some(
    (p) => p.day === state.day && p.patternId === "locked_profile" && p.rivalId === rivalId,
  );
  if (already) return state;
  return addPressures(state, [lockedProfilePressure(state.player.tier, rival.account.tier, rival.name, rules)], rivalId);
}

export function unlock(state: GameState, rivalId: string): GameState {
  const rival = state.rivals.find((r) => r.id === rivalId);
  if (state.finished || !rival || !isLocked(state, rivalId)) return state;
  const cost = unlockCost(state.player.tier, rival.account.tier, rules);
  try {
    return {
      ...state,
      error: null,
      player: {
        ...state.player,
        credits: applyCredits(state.player.credits, -cost),
        spentOnUnlocks: state.player.spentOnUnlocks + cost,
        unlocked: [...state.player.unlocked, rivalId],
      },
      actions: [...state.actions, { day: state.day, kind: "unlock", amount: cost }],
    };
  } catch (e) {
    if (e instanceof InsufficientCredits) return { ...state, error: e.message };
    throw e;
  }
}

export function nextDay(state: GameState): GameState {
  if (state.finished) return state;
  if (state.day >= GAME_DAYS) return { ...state, finished: true, error: null };
  return startDay(state, state.day + 1);
}

export function pressuresToday(state: GameState): PressureEvent[] {
  return state.pressures.filter((p) => p.day === state.day);
}

export function patternCounts(state: GameState): Record<PatternId, number> {
  const counts = {} as Record<PatternId, number>;
  for (const p of state.pressures) counts[p.patternId] = (counts[p.patternId] ?? 0) + 1;
  return counts;
}
