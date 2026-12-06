import { err, ok, type Result } from "neverthrow";
import { uniformInt } from "pure-rand/distribution/uniformInt";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import type { DomainError } from "./errors.ts";

/** Valid six-sided die face value. */
export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

/** Immutable sequence of rolled die faces for a turn. */
export type DiceSet = readonly DieFace[];

/** Positional keep flags matching each die in a DiceSet (`true` = kept). */
export type KeepMask = readonly boolean[];

/** Frequency counts for faces 1..6 (index `face - 1`). */
export type FaceHistogram = readonly [number, number, number, number, number, number];

const VALID_FACES: readonly DieFace[] = [1, 2, 3, 4, 5, 6];

/** Checks whether a numeric value is a valid DieFace (1..6). */
export function isDieFace(value: number): value is DieFace {
  return VALID_FACES.includes(value as DieFace);
}

/** Builds a 6-element frequency histogram for faces 1..6. */
export function createFaceHistogram(dice: DiceSet): FaceHistogram {
  const counts: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  for (const face of dice) {
    const idx = (face - 1) as 0 | 1 | 2 | 3 | 4 | 5;
    counts[idx] += 1;
  }
  return counts;
}

/** Sums all die faces in a DiceSet. */
export function sumDice(dice: DiceSet): number {
  let total = 0;
  for (const face of dice) {
    total += face;
  }
  return total;
}

/** Creates an all-unkept mask of the requested length. */
export function createEmptyKeepMask(diceCount: number): KeepMask {
  return Array.from({ length: diceCount }, () => false);
}

/** Purely rolls `count` dice using a cloned `pure-rand` generator. */
export function rollDiceWithRng(
  rng: RandomGenerator,
  count: number,
): { readonly dice: DiceSet; readonly nextRng: RandomGenerator } {
  const nextRng = rng.clone();
  const dice: DieFace[] = [];
  for (let i = 0; i < count; i += 1) {
    dice.push(uniformInt(nextRng, 1, 6) as DieFace);
  }
  return { dice, nextRng };
}

/**
 * Purely rerolls only unkept positions using a cloned `pure-rand` generator.
 * Returns both the updated full DiceSet and the exact unkept outcomes for 3D tray sync.
 */
export function rerollUnkeptDice(params: {
  readonly currentDice: DiceSet;
  readonly keepMask: KeepMask;
  readonly rng: RandomGenerator;
}): {
  readonly dice: DiceSet;
  readonly unkeptOutcomes: readonly DieFace[];
  readonly nextRng: RandomGenerator;
} {
  const nextRng = params.rng.clone();
  const nextDice: DieFace[] = [];
  const unkeptOutcomes: DieFace[] = [];

  for (let i = 0; i < params.currentDice.length; i += 1) {
    const face = params.currentDice[i];
    if (face === undefined) continue;
    if (params.keepMask[i]) {
      nextDice.push(face);
    } else {
      const rolled = uniformInt(nextRng, 1, 6) as DieFace;
      nextDice.push(rolled);
      unkeptOutcomes.push(rolled);
    }
  }

  return { dice: nextDice, unkeptOutcomes, nextRng };
}

/** Applies predetermined outcomes to unkept die slots in order. */
export function applyUnkeptOutcomes(params: {
  readonly currentDice: DiceSet;
  readonly keepMask: KeepMask;
  readonly unkeptOutcomes: readonly DieFace[];
}): Result<DiceSet, DomainError> {
  const expected = params.keepMask.filter((kept) => !kept).length;
  if (params.unkeptOutcomes.length !== expected) {
    return err({
      type: "InvalidDiceCount",
      expected,
      actual: params.unkeptOutcomes.length,
    });
  }

  const nextDice: DieFace[] = [];
  let cursor = 0;
  for (let i = 0; i < params.currentDice.length; i += 1) {
    const current = params.currentDice[i];
    if (current === undefined) continue;
    if (params.keepMask[i]) {
      nextDice.push(current);
    } else {
      const outcome = params.unkeptOutcomes[cursor];
      if (outcome !== undefined) {
        nextDice.push(outcome);
      }
      cursor += 1;
    }
  }
  return ok(nextDice);
}
