import fc from "fast-check";
import type { Result } from "neverthrow";
import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import { describe, expect, it } from "vitest";
import { setKeepMask, toggleKeep } from "./keepTransitions.ts";
import { BUILT_IN_RULE_PRESETS, YACHT_51_PRESET } from "./rules/presets/index.ts";
import { getOpenCategories, getPlayerScoreBreakdown, getScorePreview } from "./selectors.ts";
import type { GameState, PlayerConfig } from "./state.ts";
import { createGame, rollDice, rollDiceWithOutcomes, scoreCategory } from "./transitions.ts";

function makePlayers(count: number): PlayerConfig[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Player ${idx + 1}`,
    controller: idx === 0 ? { kind: "human" } : { kind: "bot", personalityId: "optimizer" },
  }));
}

function expectOk<T, E>(result: Result<T, E>): T {
  expect(result.isOk()).toBe(true);
  if (result.isErr()) {
    throw new Error(`Expected Ok, got Err: ${JSON.stringify(result.error)}`);
  }
  return result.value;
}

function playArbitraryTurn(
  initialState: GameState,
  initialRng: RandomGenerator,
  extraRolls: number,
): { readonly state: GameState; readonly rng: RandomGenerator } {
  const firstRoll = expectOk(rollDice(initialState, initialRng));
  let state = firstRoll.state;
  let rng = firstRoll.nextRng;

  for (let k = 0; k < extraRolls; k += 1) {
    if (state.phase.kind !== "ChoosingKeep") break;
    const masked = expectOk(setKeepMask(state, [true, false, true, false, false]));
    const rerolled = expectOk(rollDice(masked, rng));
    state = rerolled.state;
    rng = rerolled.nextRng;
  }

  if (state.phase.kind === "GameOver") {
    throw new Error("Unexpected GameOver before scoring");
  }
  const activePlayer = state.players[state.phase.activePlayerIndex];
  if (!activePlayer) throw new Error("Missing active player");

  const chosen = getOpenCategories(activePlayer, state.rule)[0];
  if (!chosen) throw new Error("Expected at least one open category");
  expect(getScorePreview(state)[chosen.id]).toBeTypeOf("number");

  const scored = expectOk(scoreCategory(state, chosen.id));
  return { state: scored.state, rng };
}

function assertChoosingKeep(state: GameState) {
  if (state.phase.kind !== "ChoosingKeep") {
    throw new Error(`Expected ChoosingKeep, got ${state.phase.kind}`);
  }
  return state.phase;
}

describe("game state machine contracts", () => {
  it("rejects invalid player counts (< 1 or > 4)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -5, max: 10 }).filter((n) => n < 1 || n > 4),
        (count) => {
          const result = createGame({
            rule: YACHT_51_PRESET,
            players: count <= 0 ? [] : makePlayers(count),
          });
          expect(result.isErr()).toBe(true);
          if (result.isErr()) {
            expect(result.error.type).toBe("InvalidPlayerCount");
          }
        },
      ),
    );
  });

  it("enforces phase guards, roll limits, and forbids scoring the same category twice", () => {
    let state = expectOk(createGame({ rule: YACHT_51_PRESET, players: makePlayers(2) }));
    let rng: RandomGenerator = xoroshiro128plus(42);

    expect(toggleKeep(state, 0).isErr()).toBe(true);
    expect(scoreCategory(state, "aces").isErr()).toBe(true);

    for (let i = 0; i < 3; i += 1) {
      const rolled = expectOk(rollDice(state, rng));
      state = rolled.state;
      rng = rolled.nextRng;
    }
    expect(state.phase.kind).toBe("ReadyToScore");

    const fourthRoll = rollDice(state, rng);
    expect(fourthRoll.isErr()).toBe(true);
    if (fourthRoll.isErr()) expect(fourthRoll.error.type).toBe("NoRollsRemaining");

    state = expectOk(scoreCategory(state, "aces")).state;
    const p1Roll = expectOk(rollDice(state, rng));
    state = expectOk(scoreCategory(p1Roll.state, "aces")).state;
    rng = p1Roll.nextRng;

    const p0Roll = expectOk(rollDice(state, rng));
    const dup = scoreCategory(p0Roll.state, "aces");
    expect(dup.isErr()).toBe(true);
    if (dup.isErr()) expect(dup.error.type).toBe("CategoryAlreadyScored");
  });

  it("completes arbitrary full-round 1..4 player games cleanly to GameOver across presets", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...BUILT_IN_RULE_PRESETS),
        fc.integer({ min: 1, max: 4 }),
        fc.integer(),
        fc.array(fc.integer({ min: 0, max: 2 }), { minLength: 52, maxLength: 52 }),
        (preset, playerCount, seed, rerollsPerTurn) => {
          let state = expectOk(createGame({ rule: preset, players: makePlayers(playerCount) }));
          let rng: RandomGenerator = xoroshiro128plus(seed);
          let turnCounter = 0;

          while (state.phase.kind !== "GameOver") {
            const extraRolls = rerollsPerTurn[turnCounter % rerollsPerTurn.length] ?? 0;
            const next = playArbitraryTurn(state, rng, extraRolls);
            state = next.state;
            rng = next.rng;
            turnCounter += 1;
          }

          expect(turnCounter).toBe(playerCount * preset.categories.length);
          expect(state.phase.winnerIndices.length).toBeGreaterThanOrEqual(1);
          for (const player of state.players) {
            expect(Object.keys(player.scoreSheet.scores)).toHaveLength(preset.categories.length);
            expect(getPlayerScoreBreakdown(player, state.rule).total).toBeGreaterThanOrEqual(0);
          }
          expect(rollDice(state, rng).isErr()).toBe(true);
          expect(rollDiceWithOutcomes(state, [1, 2, 3, 4, 5]).isErr()).toBe(true);
        },
      ),
      { numRuns: 24 },
    );
  });

  it("awards upper bonus iff upper sum >= upperBonusThreshold", () => {
    let state = expectOk(createGame({ rule: YACHT_51_PRESET, players: makePlayers(1) }));
    const upperTarget: ReadonlyArray<
      readonly [string, readonly [1 | 2 | 3 | 4 | 5 | 6, ...Array<1 | 2 | 3 | 4 | 5 | 6>]]
    > = [
      ["aces", [1, 1, 1, 2, 3]],
      ["twos", [2, 2, 2, 1, 3]],
      ["threes", [3, 3, 3, 1, 2]],
      ["fours", [4, 4, 4, 1, 2]],
      ["fives", [5, 5, 5, 1, 2]],
      ["sixes", [6, 6, 6, 1, 2]],
    ];

    for (const [catId, outcomes] of upperTarget) {
      const rolled = expectOk(rollDiceWithOutcomes(state, outcomes));
      state = expectOk(scoreCategory(rolled, catId)).state;
    }

    const player = state.players[0];
    if (!player) throw new Error("Missing player");
    const breakdown = getPlayerScoreBreakdown(player, YACHT_51_PRESET);
    expect(breakdown.upperSum).toBe(63);
    expect(breakdown.upperBonus).toBe(35);
    expect(breakdown.total).toBe(98);
  });

  it("preserves kept dice across sequential rerolls and toggles keep mask cleanly", () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 1, maxLength: 5 }),
        (seed, toggleIndices) => {
          const initial = expectOk(createGame({ rule: YACHT_51_PRESET, players: makePlayers(1) }));
          const firstRoll = expectOk(rollDice(initial, xoroshiro128plus(seed)));
          let state = firstRoll.state;

          for (const idx of toggleIndices) {
            const beforeMask = assertChoosingKeep(state).keepMask;
            const toggled = expectOk(toggleKeep(state, idx));
            expect(assertChoosingKeep(toggled).keepMask[idx]).toBe(!beforeMask[idx]);
            const reverted = expectOk(toggleKeep(toggled, idx));
            expect(assertChoosingKeep(reverted).keepMask).toEqual(beforeMask);
            state = toggled;
          }

          const phaseBefore = assertChoosingKeep(state);
          const rerolled = expectOk(rollDice(state, firstRoll.nextRng));
          if (
            rerolled.state.phase.kind === "WaitingRoll" ||
            rerolled.state.phase.kind === "GameOver"
          ) {
            throw new Error(`Unexpected phase after reroll: ${rerolled.state.phase.kind}`);
          }
          expect(rerolled.state.phase.keepMask).toEqual(phaseBefore.keepMask);
          for (const [i, kept] of phaseBefore.keepMask.entries()) {
            if (kept) expect(rerolled.state.phase.dice[i]).toBe(phaseBefore.dice[i]);
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});
