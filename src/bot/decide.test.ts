import fc from "fast-check";
import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import { describe, expect, it } from "vitest";
import {
  BUILT_IN_RULE_PRESETS,
  CLASSIC_YAHTZEE_PRESET,
  createGame,
  type DieFace,
  type GameState,
  getOpenCategories,
  rollDice,
  rollDiceWithOutcomes,
  scoreCategory,
  setKeepMask,
  YACHT_51_PRESET,
} from "../domain/index.ts";
import { type BotAction, decideBotAction } from "./decide.ts";
import { BOT_PERSONALITIES, BOT_PERSONALITY_LIST } from "./personalities.ts";
import { getBotReaction, getBotReactionBilingual } from "./reactions.ts";

const personalityArb = fc.constantFrom(...BOT_PERSONALITY_LIST);

function makeReachableBotState(
  seed: number,
  personalityId: string,
  rollCount: number,
): { readonly state: GameState; readonly rng: RandomGenerator } {
  const initial = createGame({
    rule: YACHT_51_PRESET,
    players: [
      { id: "b1", name: "Bot", controller: { kind: "bot", personalityId } },
      { id: "b2", name: "Bot2", controller: { kind: "bot", personalityId: "optimizer" } },
    ],
  });
  if (initial.isErr()) throw new Error("Failed to create game");

  let state = initial.value;
  let rng: RandomGenerator = xoroshiro128plus(seed);
  for (let i = 0; i < rollCount; i += 1) {
    if (state.phase.kind === "ReadyToScore" || state.phase.kind === "GameOver") break;
    const rolled = rollDice(state, rng);
    if (rolled.isErr()) throw new Error("Unexpected roll error");
    state = rolled.value.state;
    rng = rolled.value.nextRng;
  }
  return { state, rng };
}

function assertLegalAction(state: GameState, action: BotAction): void {
  if (state.phase.kind === "WaitingRoll") {
    expect(action.type).toBe("RollDice");
    return;
  }
  if (state.phase.kind === "ReadyToScore") {
    expect(action.type).toBe("ScoreCategory");
    if (action.type !== "ScoreCategory") return;
    const active = state.players[state.phase.activePlayerIndex];
    expect(active).toBeDefined();
    if (!active) return;
    const openIds = new Set(getOpenCategories(active, state.rule).map((c) => c.id));
    expect(openIds.has(action.categoryId)).toBe(true);
    return;
  }
  if (state.phase.kind === "ChoosingKeep") {
    if (action.type === "RerollWithKeepMask") {
      expect(action.keepMask).toHaveLength(state.rule.config.diceCount);
      expect(setKeepMask(state, action.keepMask).isOk()).toBe(true);
    } else if (action.type === "ScoreCategory") {
      expect(scoreCategory(state, action.categoryId).isOk()).toBe(true);
    }
  }
}

function stepBotTurnAction(
  state: GameState,
  rng: RandomGenerator,
  action: BotAction,
): { readonly state: GameState; readonly rng: RandomGenerator } {
  if (action.type === "RollDice") {
    const res = rollDice(state, rng);
    expect(res.isOk()).toBe(true);
    if (res.isErr()) throw new Error("RollDice failed");
    return { state: res.value.state, rng: res.value.nextRng };
  }
  if (action.type === "RerollWithKeepMask") {
    const masked = setKeepMask(state, action.keepMask);
    expect(masked.isOk()).toBe(true);
    if (masked.isErr()) throw new Error("setKeepMask failed");
    const res = rollDice(masked.value, rng);
    expect(res.isOk()).toBe(true);
    if (res.isErr()) throw new Error("Reroll failed");
    return { state: res.value.state, rng: res.value.nextRng };
  }
  const scored = scoreCategory(state, action.categoryId);
  expect(scored.isOk()).toBe(true);
  if (scored.isErr()) throw new Error("scoreCategory failed");
  return { state: scored.value.state, rng };
}

describe("bot decision contracts", () => {
  it("always emits a legal action across arbitrary valid states and all 4 personalities", () => {
    fc.assert(
      fc.property(
        personalityArb,
        fc.integer(),
        fc.integer({ min: 0, max: 3 }),
        (profile, seed, rollCount) => {
          const { state, rng } = makeReachableBotState(seed, profile.id, rollCount);
          const decision = decideBotAction(state, rng, profile);
          expect(decision.isOk()).toBe(true);
          if (decision.isOk()) {
            assertLegalAction(state, decision.value.action);
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it("completes full matches across all built-in rule presets purely via decideBotAction", () => {
    for (const preset of BUILT_IN_RULE_PRESETS) {
      const initial = createGame({
        rule: preset,
        players: BOT_PERSONALITY_LIST.map((p) => ({
          id: p.id,
          name: p.name,
          controller: { kind: "bot", personalityId: p.id },
        })),
      });
      expect(initial.isOk()).toBe(true);
      if (initial.isErr()) return;

      let state = initial.value;
      let rng: RandomGenerator = xoroshiro128plus(preset === CLASSIC_YAHTZEE_PRESET ? 99 : 2026);
      while (state.phase.kind !== "GameOver") {
        const decision = decideBotAction(state, rng);
        expect(decision.isOk()).toBe(true);
        if (decision.isErr()) return;
        const next = stepBotTurnAction(state, decision.value.nextRng, decision.value.action);
        state = next.state;
        rng = next.rng;
      }

      expect(state.phase.kind).toBe("GameOver");
      expect(decideBotAction(state, rng).isErr()).toBe(true);
    }
  });

  it("exhibits intended personality preference: Gambler chases Yacht over small safe points", () => {
    const initial = createGame({
      rule: YACHT_51_PRESET,
      players: [
        { id: "g", name: "Gambler", controller: { kind: "bot", personalityId: "gambler" } },
      ],
    });
    if (initial.isErr()) throw new Error("Setup failed");

    const rolled = rollDiceWithOutcomes(initial.value, [5, 5, 5, 5, 2] satisfies DieFace[]);
    if (rolled.isErr()) throw new Error("Roll failed");

    const decision = decideBotAction(rolled.value, xoroshiro128plus(7), BOT_PERSONALITIES.gambler);
    expect(decision.isOk()).toBe(true);
    if (decision.isErr()) return;
    expect(decision.value.action.type).toBe("RerollWithKeepMask");
    if (decision.value.action.type === "RerollWithKeepMask") {
      expect(decision.value.action.keepMask).toEqual([true, true, true, true, false]);
    }
  });

  it("provides non-empty bilingual KO/EN summaries and reactions across all personalities", () => {
    for (const profile of BOT_PERSONALITY_LIST) {
      expect(profile.name.trim().length).toBeGreaterThan(0);
      expect(profile.nameKo.trim().length).toBeGreaterThan(0);
      expect(profile.summary.trim().length).toBeGreaterThan(0);
      expect(profile.summaryKo.trim().length).toBeGreaterThan(0);

      const pair = getBotReactionBilingual({
        personalityId: profile.id,
        points: 50,
        isYacht: true,
        isUpperBonusUnlocked: false,
      });
      expect(pair?.ko.trim().length).toBeGreaterThan(0);
      expect(pair?.en.trim().length).toBeGreaterThan(0);
      expect(
        getBotReaction(
          { personalityId: profile.id, points: 0, isYacht: false, isUpperBonusUnlocked: false },
          "en",
        ),
      ).toBeTruthy();
    }
  });
});
