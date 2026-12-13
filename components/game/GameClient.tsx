"use client";

import { useEffect, useState } from "react";
import { PATTERNS } from "@/content/patterns";
import { DEFAULT_RULES } from "@/lib/economy/rules";
import { nextTier, statusScore, TIERS } from "@/lib/economy/tiers";
import { unlockCost } from "@/lib/economy/unlocks";
import {
  checkIn,
  GAME_DAYS,
  GAME_VARIANTS,
  isGameVariant,
  rulesOf,
  type GameVariant,
  isLocked,
  leaderboard,
  newGame,
  nextDay,
  openProfile,
  pay,
  pressuresToday,
  unlock,
  type GameState,
} from "@/lib/game/game";
import { STRATEGY_INFO, windowInfo } from "@/lib/sim/strategies";
import { Countdown } from "../Countdown";
import { DuesForm } from "../DuesForm";
import { PatternTag, type GuideContext } from "../PatternTag";
import { TierBadge } from "../TierBadge";
import { Debrief } from "./Debrief";
import { runResult, type RunResult } from "@/lib/game/calm";
import { guessPattern, isAnswered, spotChoices, spotScore } from "@/lib/game/spot";

// "Resume game" is kept only in this browser's localStorage. Nothing is sent anywhere.
const SAVE_KEY = "echelon-game-v3";

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}

function loadSaved(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return typeof s?.day === "number" &&
      Array.isArray(s.rivals) &&
      Array.isArray(s.actions) &&
      s.player
      ? s
      : null;
  } catch {
    return null;
  }
}

// `/game?seed=7` always plays the same game (rivals and their choices are fixed by the seed),
// which makes demos repeatable. The current game's seed is kept in the URL.
function seedFromUrl(): number | null {
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null || !/^\d{1,10}$/.test(raw)) return null;
  const n = Number(raw);
  return n <= 4294967295 ? n : null;
}

// `/game?rules=fairer` (or no-multiplier) plays with a changed rule set.
function variantFromUrl(): GameVariant | null {
  const raw = new URLSearchParams(window.location.search).get("rules");
  return isGameVariant(raw) ? raw : null;
}

// `/game?calm=1` hides every pressure tactic (same rules, same rivals).
function calmFromUrl(): boolean {
  return new URLSearchParams(window.location.search).get("calm") === "1";
}

// `/game?spot=1` plays in "spot it first" mode.
function spotFromUrl(): boolean {
  return new URLSearchParams(window.location.search).get("spot") === "1";
}

function showSeedInUrl(
  seed: number,
  variant: GameVariant = "standard",
  calm = false,
  spot = false,
) {
  try {
    const url = new URL(window.location.href);
    if (calm) url.searchParams.set("calm", "1");
    else url.searchParams.delete("calm");
    if (spot) url.searchParams.set("spot", "1");
    else url.searchParams.delete("spot");
    url.searchParams.set("seed", String(seed));
    if (variant === "standard") url.searchParams.delete("rules");
    else url.searchParams.set("rules", variant);
    window.history.replaceState(null, "", url);
  } catch {
    // Not important if it fails.
  }
}

export function GameClient() {
  const [state, setState] = useState<GameState | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  useEffect(() => {
    const wanted = seedFromUrl();
    const wantedVariant = variantFromUrl() ?? "standard";
    const saved = loadSaved();
    const wantedCalm = calmFromUrl();
    const wantedSpot = spotFromUrl() && !wantedCalm;
    const matches =
      saved &&
      (wanted === null || saved.seed === wanted) &&
      (saved.variant ?? "standard") === wantedVariant &&
      (saved.calm === true) === wantedCalm &&
      (saved.spot === true) === wantedSpot;
    const game = matches
      ? saved
      : newGame(wanted ?? randomSeed(), wantedVariant, { calm: wantedCalm, spot: wantedSpot });
    showSeedInUrl(game.seed, game.variant ?? "standard", game.calm === true, game.spot === true);
    setState(game);
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // Private mode or storage full: the game still works, it just won't resume.
    }
  }, [state]);

  if (!state)
    return <p className="py-20 text-center text-mute">Setting the table…</p>;

  const restart = (
    seed: number = randomSeed(),
    variant: GameVariant = state.variant ?? "standard",
    opts: { calm?: boolean; compareTo?: RunResult; spot?: boolean } = {},
  ) => {
    setViewing(null);
    showSeedInUrl(seed, variant, opts.calm === true, opts.spot === true && !opts.calm);
    setState(newGame(seed, variant, opts));
  };

  if (state.finished)
    return (
      <Debrief
        state={state}
        onRestart={() => restart()}
        onReplay={(variant) =>
          restart(state.seed, variant ?? state.variant ?? "standard")
        }
        onPlaySpot={() => restart(randomSeed(), state.variant ?? "standard", { spot: true })}
        onReplayCalm={(calm) =>
          restart(state.seed, state.variant ?? "standard", {
            calm,
            compareTo: runResult(state),
          })
        }
      />
    );

  const rules = rulesOf(state);
  const variant = state.variant ?? "standard";

  const { player, day } = state;
  const ctx: GuideContext = { tier: player.tier, streak: player.streak, day };
  const board = leaderboard(state);
  const today = pressuresToday(state);
  const win = windowInfo(player, day, DEFAULT_RULES);
  const daysLeft = player.cycleEndDay - day + 1;
  const score = statusScore(player.totalDuesThisStreak, player.streak, rules);
  const next = nextTier(score, rules);
  const checkedIn = player.checkedInDay === day;
  const viewed = viewing
    ? state.rivals.find((r) => r.id === viewing)
    : undefined;
  const anyLocked = state.rivals.some((r) => isLocked(state, r.id));
  const calm = state.calm === true;

  return (
    <div className="space-y-6">
      {/* Status bar */}
      <section className="panel flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">
            Day {day} of {GAME_DAYS}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full border border-line px-3 py-1 tabular-nums">
              <span className="text-gold">✦</span> {player.credits} credits
            </span>
            <TierBadge tier={player.tier} />
            {!calm && (
              <span className="text-mute">
                Rank #{state.rank} of {board.length}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-ghost"
            onClick={() => setState(checkIn(state))}
            disabled={checkedIn}
          >
            {checkedIn ? "Checked in today" : "Check in (+10)"}
          </button>
          <button className="btn-gold" onClick={() => setState(nextDay(state))}>
            {day === GAME_DAYS ? "Finish the game" : "End day →"}
          </button>
        </div>
      </section>

      {variant !== "standard" && (
        <p className="rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
          <span className="font-semibold text-gold">
            Changed rules: {GAME_VARIANTS[variant].label}.
          </span>{" "}
          {GAME_VARIANTS[variant].description} The rivals play by the same
          rules.
        </p>
      )}

      {state.spot && (
        <p className="rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
          <span className="font-semibold text-gold">Spot it first.</span> When the club pressures you, name the tactic
          before its label appears. Spotted {spotScore(state).correct} of {spotScore(state).answered} so far.
        </p>
      )}

      {calm && (
        <p className="rounded-xl border border-[#00a888]/50 bg-[#00a888]/5 p-3 text-sm">
          <span className="font-semibold text-[#00a888]">
            Calm mode: no pressure tactics.
          </span>{" "}
          Same rules and the same rivals, but no countdowns, warnings, nudges,
          rank changes or leaderboard. Play however you like; at the end you can
          compare this run with one that had the tactics.
        </p>
      )}

      {day === 1 && !calm && (
        <p className="rounded-xl border border-line p-4 text-sm text-mute">
          You have {GAME_DAYS} days in a status club. Pay dues every 3 days to
          keep a streak and climb from Commoner to Sovereign. The app will
          pressure you, and every time it does, a gold{" "}
          <span className="text-gold">Pattern</span> box names the tactic. Your
          rivals are simple rules, not people. You decide what to do; there's no
          right answer.
        </p>
      )}

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {/* Today's pressures */}
          {!calm && (
            <section aria-labelledby="today">
              <h2 id="today" className="font-display text-2xl font-semibold">
                Today in the club
              </h2>
              {today.length === 0 ? (
                <p className="mt-2 text-sm text-mute">
                  No pressure tactics fired today.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {today.map((p) => (
                    <li key={p.id} className="panel">
                      <p className="font-semibold">{p.message}</p>
                      {state.spot && !isAnswered(state, p.id) ? (
                        <div className="mt-2 rounded-lg border border-dashed border-gold/60 p-3">
                          <p className="text-sm">
                            <span className="font-semibold text-gold">Pressure tactic (label hidden).</span> Which one
                            is it?
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {spotChoices(p.patternId, state.seed, p.id).map((c) => (
                              <button
                                key={c}
                                className="btn-ghost"
                                onClick={() => setState(guessPattern(state, p.id, c))}
                              >
                                {PATTERNS[c].name}
                              </button>
                            ))}
                            <button
                              className="text-xs text-mute underline hover:text-cream"
                              onClick={() => setState(guessPattern(state, p.id, null))}
                            >
                              Show me
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {state.spot && (
                            <p className="mt-2 text-sm" role="status">
                              {state.guesses?.[p.id] === p.patternId ? (
                                <span className="text-[#00a888]">✓ You spotted it.</span>
                              ) : state.guesses?.[p.id] === null ? (
                                <span className="text-mute">Here it is:</span>
                              ) : (
                                <span className="text-[#e76624]">
                                  ✗ Not quite: you picked {PATTERNS[state.guesses![p.id]!].name}.
                                </span>
                              )}
                            </p>
                          )}
                          <PatternTag patternId={p.patternId} context={ctx} />
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Dues */}
          <section className="panel" aria-labelledby="dues">
            <h2 id="dues" className="eyebrow">
              Dues
            </h2>
            {win.open && calm ? (
              <p className="mt-2 text-sm text-mute">
                This cycle is open until day {player.cycleEndDay} (minimum{" "}
                {rules.minDues} credits).
              </p>
            ) : win.open ? (
              <div className="mt-2">
                <Countdown daysLeft={daysLeft} />
                <p className="text-sm text-mute">
                  until this cycle closes (pay at least {rules.minDues} credits)
                </p>
                <PatternTag patternId="countdown" context={ctx} />
              </div>
            ) : (
              <p className="mt-2 text-sm text-mute">
                Paid. Your next cycle opens on day{" "}
                {player.cycleEndDay - DEFAULT_RULES.duesCycleDays + 1}.
              </p>
            )}
            <div className="mt-4">
              <DuesForm
                rules={rules}
                key={day}
                credits={player.credits}
                streak={player.streak}
                totalDues={player.totalDuesThisStreak}
                tier={player.tier}
                open={win.open}
                onPay={(amount) => setState(pay(state, amount))}
              />
            </div>
          </section>

          {/* Status */}
          <section className="panel" aria-labelledby="status">
            <h2 id="status" className="eyebrow">
              Your status
            </h2>
            <dl className="mt-3 grid grid-cols-3 gap-4 text-center">
              <div>
                <dt className="text-xs text-mute">Status score</dt>
                <dd className="font-display text-3xl font-semibold tabular-nums">
                  {Math.round(score)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mute">Streak</dt>
                <dd className="font-display text-3xl font-semibold tabular-nums">
                  {player.streak}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mute">Spent on status</dt>
                <dd className="font-display text-3xl font-semibold tabular-nums">
                  {player.spentOnDues + player.spentOnUnlocks}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-mute">
              Score = dues this streak × (1 + {rules.streakMultiplier} ×
              streak).{" "}
              {rules.resetMode === "halve"
                ? "Missing a deadline halves both."
                : "Missing a deadline resets both to zero."}
              {rules.streakFreezes > 0 &&
                ` Streak freezes left: ${Math.max(0, rules.streakFreezes - (player.freezesUsed ?? 0))}.`}
            </p>
            {next && !calm && (
              <div className="mt-4">
                <div className="flex justify-between text-xs text-mute">
                  <span>{player.tier}</span>
                  <span>
                    {next.pointsNeeded} points to {next.tier}
                  </span>
                </div>
                <div
                  className="mt-1 h-2 overflow-hidden rounded-full bg-velvet"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-gold"
                    style={{
                      width: `${Math.min(100, (score / (score + next.pointsNeeded)) * 100)}%`,
                    }}
                  />
                </div>
                <PatternTag patternId="almost_next_tier" context={ctx} />
              </div>
            )}
          </section>
        </div>

        {/* Leaderboard */}
        <aside className="space-y-4">
          {!calm && (
            <section className="panel" aria-labelledby="board">
              <h2 id="board" className="eyebrow">
                Leaderboard
              </h2>
              <ol className="mt-3 space-y-1 text-sm">
                {board.map((e, i) => {
                  const locked = !e.isPlayer && isLocked(state, e.id);
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        disabled={e.isPlayer}
                        onClick={() => {
                          setViewing(e.id);
                          setState(openProfile(state, e.id));
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left ${
                          e.isPlayer
                            ? "bg-gold/10 font-semibold"
                            : "hover:bg-velvet"
                        } ${viewing === e.id ? "ring-1 ring-gold" : ""}`}
                      >
                        <span className="w-6 text-right tabular-nums text-mute">
                          {i + 1}
                        </span>
                        <span className="flex-1 truncate">{e.name}</span>
                        <TierBadge tier={e.tier} />
                        <span
                          className={`w-10 text-right tabular-nums ${locked ? "locked" : ""}`}
                        >
                          {locked ? "000" : Math.round(e.score)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <PatternTag patternId="rank_drop" context={ctx} />
              {anyLocked && (
                <PatternTag patternId="locked_profile" context={ctx} />
              )}
            </section>
          )}

          {viewed && !calm && (
            <section className="panel" aria-labelledby="profile">
              <h2 id="profile" className="font-display text-2xl font-semibold">
                {viewed.name}
              </h2>
              <div className="mt-1">
                <TierBadge tier={viewed.account.tier} />
              </div>
              {isLocked(state, viewed.id) ? (
                <div className="mt-3 space-y-3 text-sm">
                  <p className="locked text-mute">
                    Streak 12 · Score 999 · Member since day 1
                  </p>
                  <button
                    className="btn-gold"
                    onClick={() => setState(unlock(state, viewed.id))}
                  >
                    Unlock for {unlockCost(player.tier, viewed.account.tier)}{" "}
                    credits
                  </button>
                  <PatternTag patternId="locked_profile" context={ctx} />
                </div>
              ) : (
                <div className="mt-3 space-y-2 text-sm">
                  <p>
                    Streak {viewed.account.streak} · Score{" "}
                    {Math.round(
                      statusScore(
                        viewed.account.totalDuesThisStreak,
                        viewed.account.streak,
                        rules,
                      ),
                    )}{" "}
                    · Credits {viewed.account.credits}
                  </p>
                  <p className="text-mute">
                    Behind the profile: this rival is the rule{" "}
                    <span className="text-cream">{viewed.strategy}</span>.{" "}
                    {STRATEGY_INFO[viewed.spec.kind]}
                  </p>
                </div>
              )}
            </section>
          )}

          <section className="text-xs text-mute">
            <p>Tiers: {TIERS.join(" → ")}</p>
            <p className="mt-1">
              Patterns seen so far:{" "}
              {new Set(state.pressures.map((p) => p.patternId)).size} of{" "}
              {Object.keys(PATTERNS).length}
            </p>
            <p className="mt-3">
              Game seed {state.seed}. Share{" "}
              <code className="text-cream">/game?seed={state.seed}</code> to
              replay these exact rivals.
            </p>
            <p className="mt-3">Play this seed with different rules:</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {(Object.keys(GAME_VARIANTS) as GameVariant[]).map((v) => (
                <button
                  key={v}
                  className={`rounded-full border px-3 py-1 ${v === variant ? "border-gold text-gold" : "border-line hover:text-cream"}`}
                  onClick={() => restart(state.seed, v)}
                  aria-pressed={v === variant}
                >
                  {GAME_VARIANTS[v].label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-4">
              <button
                className="underline hover:text-cream"
                onClick={() => restart(state.seed)}
              >
                Restart this game
              </button>
              <button
                className="underline hover:text-cream"
                onClick={() => restart()}
              >
                New random game
              </button>
              {!state.spot && !calm && (
                <button
                  className="underline hover:text-cream"
                  onClick={() => restart(state.seed, variant, { spot: true })}
                >
                  Play in spot-it-first mode
                </button>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
