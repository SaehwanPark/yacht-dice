import fc from "fast-check";
import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import { describe, expect, it } from "vitest";
import {
  applyUnkeptOutcomes,
  type DieFace,
  isDieFace,
  rerollUnkeptDice,
  rollDiceWithRng,
} from "./dice.ts";

const dieFaceArb = fc.integer({ min: 1, max: 6 }) as fc.Arbitrary<DieFace>;
const dice5Arb = fc.array(dieFaceArb, { minLength: 5, maxLength: 5 });
const mask5Arb = fc.array(fc.boolean(), { minLength: 5, maxLength: 5 });

describe("dice primitives contract", () => {
  it("accepts integers 1..6 and rejects values outside 1..6", () => {
    fc.assert(
      fc.property(dieFaceArb, (face) => {
        expect(isDieFace(face)).toBe(true);
      }),
    );

    fc.assert(
      fc.property(
        fc.integer().filter((n) => n < 1 || n > 6),
        (invalid) => {
          expect(isDieFace(invalid)).toBe(false);
        },
      ),
    );
  });

  it("rollDiceWithRng is deterministic for a given seed and does not mutate input RNG", () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 1, max: 8 }), (seed, count) => {
        const rng = xoroshiro128plus(seed);
        const beforeState = rng.getState();
        const first = rollDiceWithRng(rng, count);
        const second = rollDiceWithRng(rng, count);

        expect(rng.getState()).toEqual(beforeState);
        expect(first.dice).toEqual(second.dice);
        expect(first.dice).toHaveLength(count);
        for (const face of first.dice) {
          expect(isDieFace(face)).toBe(true);
        }
      }),
    );
  });

  it("rerollUnkeptDice preserves kept positions and matches unkeptOutcomes length", () => {
    fc.assert(
      fc.property(dice5Arb, mask5Arb, fc.integer(), (currentDice, keepMask, seed) => {
        const rng = xoroshiro128plus(seed);
        const result = rerollUnkeptDice({ currentDice, keepMask, rng });
        const unkeptCount = keepMask.filter((kept) => !kept).length;

        expect(result.unkeptOutcomes).toHaveLength(unkeptCount);
        expect(result.dice).toHaveLength(currentDice.length);

        for (let i = 0; i < currentDice.length; i += 1) {
          if (keepMask[i]) {
            expect(result.dice[i]).toBe(currentDice[i]);
          }
        }

        const reapplied = applyUnkeptOutcomes({
          currentDice,
          keepMask,
          unkeptOutcomes: result.unkeptOutcomes,
        });
        expect(reapplied.isOk()).toBe(true);
        if (reapplied.isOk()) {
          expect(reapplied.value).toEqual(result.dice);
        }
      }),
    );
  });
});
