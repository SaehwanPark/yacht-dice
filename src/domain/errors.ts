/**
 * Exhaustiveness guard for discriminated-union switch statements.
 * Triggers a compile-time error whenever a union member goes unhandled.
 */
export function exhaustiveCheck(value: never): never {
  throw new Error(`Unhandled discriminated union variant: ${JSON.stringify(value)}`);
}

/**
 * Typed domain errors returned inside `neverthrow` `Result` values
 * instead of throwing exceptions across pure domain boundaries.
 */
export type DomainError =
  | {
      readonly type: "InvalidRulePreset";
      readonly message: string;
      readonly issues: readonly string[];
    }
  | {
      readonly type: "InvalidPlayerCount";
      readonly count: number;
      readonly min: number;
      readonly max: number;
    }
  | {
      readonly type: "InvalidPhase";
      readonly action: string;
      readonly actualPhase: string;
    }
  | {
      readonly type: "InvalidDiceCount";
      readonly expected: number;
      readonly actual: number;
    }
  | {
      readonly type: "InvalidDieIndex";
      readonly index: number;
      readonly diceCount: number;
    }
  | {
      readonly type: "InvalidKeepMask";
      readonly expectedLength: number;
      readonly actualLength: number;
    }
  | {
      readonly type: "NoRollsRemaining";
      readonly maxRollsPerTurn: number;
    }
  | {
      readonly type: "UnknownCategory";
      readonly categoryId: string;
    }
  | {
      readonly type: "CategoryAlreadyScored";
      readonly categoryId: string;
      readonly playerId: string;
    }
  | {
      readonly type: "GameAlreadyOver";
    };
