import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isDieFace } from "./dice.ts";

describe("dice smoke contract", () => {
  it("accepts integers 1..6 and rejects values outside 1..6", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), (face) => {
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
});
