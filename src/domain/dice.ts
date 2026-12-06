/** Valid six-sided die face value. */
export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

const VALID_FACES: readonly DieFace[] = [1, 2, 3, 4, 5, 6];

/** Checks whether a numeric value is a valid DieFace (1..6). */
export function isDieFace(value: number): value is DieFace {
  return VALID_FACES.includes(value as DieFace);
}
