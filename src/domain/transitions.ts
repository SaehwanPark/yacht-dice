import { err, ok, type Result } from "neverthrow";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import {
  applyUnkeptOutcomes,
  createEmptyKeepMask,
  type DiceSet,
  type DieFace,
  type KeepMask,
  rerollUnkeptDice,
  rollDiceWithRng,
} from "./dice.ts";
import { type DomainError, exhaustiveCheck } from "./errors.ts";
import { evaluateTurnScore } from "./rules/evaluators.ts";
import type { RulePreset } from "./rules/schema.ts";
import { computeWinnerIndices } from "./selectors.ts";
import type { GameState, PlayerConfig, PlayerState, TurnPhase } from "./state.ts";

const MIN_PLAYERS = 1;
const MAX_PLAYERS = 4;

/** Result payload produced by a roll transition. */
export interface RollTransitionResult {
  readonly state: GameState;
  readonly rolledOutcomes: readonly DieFace[];
  readonly nextRng: RandomGenerator;
}

/** Result payload produced by scoring a category. */
export interface ScoreTransitionResult {
  readonly state: GameState;
  readonly categoryId: string;
  readonly points: number;
  readonly awardsYachtBonus: boolean;
}

/** Creates a fresh match state at Round 1, Player 0, `WaitingRoll`. */
export function createGame(options: {
  readonly rule: RulePreset;
  readonly players: readonly PlayerConfig[];
}): Result<GameState, DomainError> {
  if (options.players.length < MIN_PLAYERS || options.players.length > MAX_PLAYERS) {
    return err({
      type: "InvalidPlayerCount",
      count: options.players.length,
      min: MIN_PLAYERS,
      max: MAX_PLAYERS,
    });
  }

  const players: PlayerState[] = options.players.map((config) => ({
    id: config.id,
    name: config.name,
    controller: config.controller,
    scoreSheet: { scores: {}, yachtBonusCount: 0 },
  }));

  return ok({
    rule: options.rule,
    players,
    phase: {
      kind: "WaitingRoll",
      round: 1,
      activePlayerIndex: 0,
      rollsUsed: 0,
    },
  });
}

function buildPostRollPhase(params: {
  readonly round: number;
  readonly activePlayerIndex: number;
  readonly rollsUsed: number;
  readonly maxRollsPerTurn: number;
  readonly dice: DiceSet;
  readonly keepMask: KeepMask;
}): TurnPhase {
  if (params.rollsUsed >= params.maxRollsPerTurn) {
    return {
      kind: "ReadyToScore",
      round: params.round,
      activePlayerIndex: params.activePlayerIndex,
      rollsUsed: params.rollsUsed,
      dice: params.dice,
      keepMask: params.keepMask,
    };
  }
  return {
    kind: "ChoosingKeep",
    round: params.round,
    activePlayerIndex: params.activePlayerIndex,
    rollsUsed: params.rollsUsed,
    dice: params.dice,
    keepMask: params.keepMask,
  };
}

/** Purely rolls unkept dice using the injected `pure-rand` generator. */
export function rollDice(
  state: GameState,
  rng: RandomGenerator,
): Result<RollTransitionResult, DomainError> {
  const { phase, rule } = state;
  switch (phase.kind) {
    case "GameOver":
      return err({ type: "GameAlreadyOver" });
    case "ReadyToScore":
      return err({ type: "NoRollsRemaining", maxRollsPerTurn: rule.config.maxRollsPerTurn });
    case "WaitingRoll": {
      const { dice, nextRng } = rollDiceWithRng(rng, rule.config.diceCount);
      const keepMask = createEmptyKeepMask(rule.config.diceCount);
      const nextPhase = buildPostRollPhase({
        round: phase.round,
        activePlayerIndex: phase.activePlayerIndex,
        rollsUsed: 1,
        maxRollsPerTurn: rule.config.maxRollsPerTurn,
        dice,
        keepMask,
      });
      return ok({ state: { ...state, phase: nextPhase }, rolledOutcomes: dice, nextRng });
    }
    case "ChoosingKeep": {
      const rerolled = rerollUnkeptDice({
        currentDice: phase.dice,
        keepMask: phase.keepMask,
        rng,
      });
      const nextPhase = buildPostRollPhase({
        round: phase.round,
        activePlayerIndex: phase.activePlayerIndex,
        rollsUsed: phase.rollsUsed + 1,
        maxRollsPerTurn: rule.config.maxRollsPerTurn,
        dice: rerolled.dice,
        keepMask: phase.keepMask,
      });
      return ok({
        state: { ...state, phase: nextPhase },
        rolledOutcomes: rerolled.unkeptOutcomes,
        nextRng: rerolled.nextRng,
      });
    }
    default:
      return exhaustiveCheck(phase);
  }
}

/** Applies explicit predetermined die outcomes for unkept slots (for replay or testing). */
export function rollDiceWithOutcomes(
  state: GameState,
  outcomes: readonly DieFace[],
): Result<GameState, DomainError> {
  const { phase, rule } = state;
  switch (phase.kind) {
    case "GameOver":
      return err({ type: "GameAlreadyOver" });
    case "ReadyToScore":
      return err({ type: "NoRollsRemaining", maxRollsPerTurn: rule.config.maxRollsPerTurn });
    case "WaitingRoll": {
      if (outcomes.length !== rule.config.diceCount) {
        return err({
          type: "InvalidDiceCount",
          expected: rule.config.diceCount,
          actual: outcomes.length,
        });
      }
      const nextPhase = buildPostRollPhase({
        round: phase.round,
        activePlayerIndex: phase.activePlayerIndex,
        rollsUsed: 1,
        maxRollsPerTurn: rule.config.maxRollsPerTurn,
        dice: outcomes,
        keepMask: createEmptyKeepMask(rule.config.diceCount),
      });
      return ok({ ...state, phase: nextPhase });
    }
    case "ChoosingKeep": {
      const merged = applyUnkeptOutcomes({
        currentDice: phase.dice,
        keepMask: phase.keepMask,
        unkeptOutcomes: outcomes,
      });
      if (merged.isErr()) return err(merged.error);
      const nextPhase = buildPostRollPhase({
        round: phase.round,
        activePlayerIndex: phase.activePlayerIndex,
        rollsUsed: phase.rollsUsed + 1,
        maxRollsPerTurn: rule.config.maxRollsPerTurn,
        dice: merged.value,
        keepMask: phase.keepMask,
      });
      return ok({ ...state, phase: nextPhase });
    }
    default:
      return exhaustiveCheck(phase);
  }
}

/** Toggles keep state for one die index during `ChoosingKeep`. */
export function toggleKeep(state: GameState, dieIndex: number): Result<GameState, DomainError> {
  if (state.phase.kind === "GameOver") {
    return err({ type: "GameAlreadyOver" });
  }
  if (state.phase.kind !== "ChoosingKeep") {
    return err({
      type: "InvalidPhase",
      action: "toggleKeep",
      actualPhase: state.phase.kind,
    });
  }
  const diceCount = state.rule.config.diceCount;
  if (dieIndex < 0 || dieIndex >= diceCount) {
    return err({ type: "InvalidDieIndex", index: dieIndex, diceCount });
  }
  const keepMask = state.phase.keepMask.map((kept, idx) => (idx === dieIndex ? !kept : kept));
  return ok({ ...state, phase: { ...state.phase, keepMask } });
}

/** Replaces the entire KeepMask during `ChoosingKeep` (used by bots and batch updates). */
export function setKeepMask(state: GameState, keepMask: KeepMask): Result<GameState, DomainError> {
  if (state.phase.kind === "GameOver") {
    return err({ type: "GameAlreadyOver" });
  }
  if (state.phase.kind !== "ChoosingKeep") {
    return err({
      type: "InvalidPhase",
      action: "setKeepMask",
      actualPhase: state.phase.kind,
    });
  }
  const expectedLength = state.rule.config.diceCount;
  if (keepMask.length !== expectedLength) {
    return err({
      type: "InvalidKeepMask",
      expectedLength,
      actualLength: keepMask.length,
    });
  }
  return ok({ ...state, phase: { ...state.phase, keepMask: [...keepMask] } });
}

function advanceTurnPhase(params: {
  readonly round: number;
  readonly activePlayerIndex: number;
  readonly players: readonly PlayerState[];
  readonly rule: RulePreset;
}): TurnPhase {
  const nextPlayerIndex = (params.activePlayerIndex + 1) % params.players.length;
  const nextRound = nextPlayerIndex === 0 ? params.round + 1 : params.round;
  const totalRounds = params.rule.categories.length;

  if (nextRound > totalRounds) {
    return {
      kind: "GameOver",
      totalRounds,
      winnerIndices: computeWinnerIndices(params.players, params.rule),
    };
  }

  return {
    kind: "WaitingRoll",
    round: nextRound,
    activePlayerIndex: nextPlayerIndex,
    rollsUsed: 0,
  };
}

/** Scores an open category with current dice and advances to the next player or `GameOver`. */
export function scoreCategory(
  state: GameState,
  categoryId: string,
): Result<ScoreTransitionResult, DomainError> {
  const { phase, rule, players } = state;
  if (phase.kind === "GameOver") {
    return err({ type: "GameAlreadyOver" });
  }
  if (phase.kind === "WaitingRoll") {
    return err({ type: "InvalidPhase", action: "scoreCategory", actualPhase: phase.kind });
  }

  const category = rule.categories.find((cat) => cat.id === categoryId);
  if (!category) {
    return err({ type: "UnknownCategory", categoryId });
  }

  const activePlayer = players[phase.activePlayerIndex];
  if (!activePlayer) {
    return err({ type: "InvalidPhase", action: "scoreCategory", actualPhase: phase.kind });
  }
  if (activePlayer.scoreSheet.scores[categoryId] !== undefined) {
    return err({ type: "CategoryAlreadyScored", categoryId, playerId: activePlayer.id });
  }

  const { points, awardsYachtBonus } = evaluateTurnScore({
    dice: phase.dice,
    category,
    rule,
    existingScores: activePlayer.scoreSheet.scores,
  });

  const nextPlayers = players.map((player, index) => {
    if (index !== phase.activePlayerIndex) return player;
    return {
      ...player,
      scoreSheet: {
        scores: { ...player.scoreSheet.scores, [categoryId]: points },
        yachtBonusCount: player.scoreSheet.yachtBonusCount + (awardsYachtBonus ? 1 : 0),
      },
    };
  });

  const nextPhase = advanceTurnPhase({
    round: phase.round,
    activePlayerIndex: phase.activePlayerIndex,
    players: nextPlayers,
    rule,
  });

  return ok({
    state: { rule, players: nextPlayers, phase: nextPhase },
    categoryId,
    points,
    awardsYachtBonus,
  });
}
