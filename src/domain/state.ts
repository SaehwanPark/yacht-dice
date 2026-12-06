import type { DiceSet, KeepMask } from "./dice.ts";
import type { RulePreset } from "./rules/schema.ts";

/** Identifies whether a participant is human or an AI bot with a personality id. */
export type PlayerController =
  | { readonly kind: "human" }
  | { readonly kind: "bot"; readonly personalityId: string };

/** Input configuration for creating a participant in a match. */
export interface PlayerConfig {
  readonly id: string;
  readonly name: string;
  readonly controller: PlayerController;
}

/** Immutable scorecard state for a single player. */
export interface PlayerScoreSheet {
  readonly scores: Readonly<Record<string, number>>;
  readonly yachtBonusCount: number;
}

/** Participant state including identity, controller, and scorecard. */
export interface PlayerState {
  readonly id: string;
  readonly name: string;
  readonly controller: PlayerController;
  readonly scoreSheet: PlayerScoreSheet;
}

/**
 * Discriminated union representing every legal turn phase.
 * Eliminates impossible states (e.g. toggling keep before rolling or rolling after maxRolls).
 */
export type TurnPhase =
  | {
      readonly kind: "WaitingRoll";
      readonly round: number;
      readonly activePlayerIndex: number;
      readonly rollsUsed: 0;
    }
  | {
      readonly kind: "ChoosingKeep";
      readonly round: number;
      readonly activePlayerIndex: number;
      readonly rollsUsed: number;
      readonly dice: DiceSet;
      readonly keepMask: KeepMask;
    }
  | {
      readonly kind: "ReadyToScore";
      readonly round: number;
      readonly activePlayerIndex: number;
      readonly rollsUsed: number;
      readonly dice: DiceSet;
      readonly keepMask: KeepMask;
    }
  | {
      readonly kind: "GameOver";
      readonly totalRounds: number;
      readonly winnerIndices: readonly number[];
    };

/** Root immutable game state passed across pure transitions. */
export interface GameState {
  readonly rule: RulePreset;
  readonly players: readonly PlayerState[];
  readonly phase: TurnPhase;
}
