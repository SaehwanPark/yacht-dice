import { err, ok, type Result } from "neverthrow";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import {
  type DomainError,
  exhaustiveCheck,
  type GameState,
  getOpenCategories,
  isAllSameFace,
  type KeepMask,
} from "../domain/index.ts";
import { getPersonalityProfile, type PersonalityProfile } from "./personalities.ts";
import { evaluateKeepCandidates, pickBestCategory } from "./simulation.ts";

/** Legal action emitted by the pure bot decision engine. */
export type BotAction =
  | { readonly type: "RollDice" }
  | { readonly type: "RerollWithKeepMask"; readonly keepMask: KeepMask }
  | { readonly type: "ScoreCategory"; readonly categoryId: string };

/** Bot decision output paired with updated pure RNG state. */
export interface BotDecisionResult {
  readonly action: BotAction;
  readonly nextRng: RandomGenerator;
  readonly personalityId: string;
}

function resolveProfile(
  state: GameState,
  explicitProfile?: PersonalityProfile,
): PersonalityProfile {
  if (explicitProfile) return explicitProfile;
  if (state.phase.kind === "GameOver") return getPersonalityProfile("optimizer");
  const player = state.players[state.phase.activePlayerIndex];
  if (player?.controller.kind === "bot") {
    return getPersonalityProfile(player.controller.personalityId);
  }
  return getPersonalityProfile("optimizer");
}

function decideChoosingKeep(params: {
  readonly state: GameState;
  readonly rng: RandomGenerator;
  readonly profile: PersonalityProfile;
}): Result<BotDecisionResult, DomainError> {
  const { state, rng, profile } = params;
  if (state.phase.kind !== "ChoosingKeep") {
    return err({
      type: "InvalidPhase",
      action: "decideChoosingKeep",
      actualPhase: state.phase.kind,
    });
  }
  const player = state.players[state.phase.activePlayerIndex];
  if (!player) {
    return err({
      type: "InvalidPhase",
      action: "decideChoosingKeep",
      actualPhase: state.phase.kind,
    });
  }

  const openCategories = getOpenCategories(player, state.rule);
  const immediatePick = pickBestCategory({
    dice: state.phase.dice,
    rule: state.rule,
    player,
    openCategories,
    profile,
    isYachtRoll: isAllSameFace(state.phase.dice),
  });
  if (!immediatePick) return err({ type: "GameAlreadyOver" });

  const rollsRemaining = state.rule.config.maxRollsPerTurn - state.phase.rollsUsed;
  const { evaluations, nextRng } = evaluateKeepCandidates({
    state,
    dice: state.phase.dice,
    rollsRemaining,
    profile,
    rng,
  });

  const bestCandidate = evaluations[0];
  const shouldScoreNow =
    !bestCandidate ||
    bestCandidate.unkeptCount === 0 ||
    immediatePick.utility >= bestCandidate.expectedUtility;

  const action: BotAction = shouldScoreNow
    ? { type: "ScoreCategory", categoryId: immediatePick.category.id }
    : { type: "RerollWithKeepMask", keepMask: bestCandidate.keepMask };

  return ok({ action, nextRng, personalityId: profile.id });
}

function decideReadyToScore(params: {
  readonly state: GameState;
  readonly rng: RandomGenerator;
  readonly profile: PersonalityProfile;
}): Result<BotDecisionResult, DomainError> {
  const { state, rng, profile } = params;
  if (state.phase.kind !== "ReadyToScore") {
    return err({
      type: "InvalidPhase",
      action: "decideReadyToScore",
      actualPhase: state.phase.kind,
    });
  }

  const player = state.players[state.phase.activePlayerIndex];
  if (!player) {
    return err({
      type: "InvalidPhase",
      action: "decideReadyToScore",
      actualPhase: state.phase.kind,
    });
  }

  const openCategories = getOpenCategories(player, state.rule);
  const bestPick = pickBestCategory({
    dice: state.phase.dice,
    rule: state.rule,
    player,
    openCategories,
    profile,
    isYachtRoll: isAllSameFace(state.phase.dice),
  });
  if (!bestPick) {
    return err({ type: "GameAlreadyOver" });
  }

  return ok({
    action: { type: "ScoreCategory", categoryId: bestPick.category.id },
    nextRng: rng,
    personalityId: profile.id,
  });
}

/**
 * Computes a single legal bot action for the current `GameState` using only
 * rule metadata, domain evaluators, and the injected `pure-rand` generator.
 */
export function decideBotAction(
  state: GameState,
  rng: RandomGenerator,
  explicitProfile?: PersonalityProfile,
): Result<BotDecisionResult, DomainError> {
  const profile = resolveProfile(state, explicitProfile);
  switch (state.phase.kind) {
    case "GameOver":
      return err({ type: "GameAlreadyOver" });
    case "WaitingRoll":
      return ok({
        action: { type: "RollDice" },
        nextRng: rng,
        personalityId: profile.id,
      });
    case "ChoosingKeep":
      return decideChoosingKeep({ state, rng, profile });
    case "ReadyToScore":
      return decideReadyToScore({ state, rng, profile });
    default:
      return exhaustiveCheck(state.phase);
  }
}
