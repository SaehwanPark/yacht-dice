import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type DieFace, sumDice } from "../dice.ts";
import { evaluateCategoryScore, getCategoryMaxScore } from "./evaluators.ts";
import { YACHT_51_PRESET } from "./presets/index.ts";
import { parseRulePreset } from "./schema.ts";

const dieFaceArb = fc.integer({ min: 1, max: 6 }) as fc.Arbitrary<DieFace>;
const dice5Arb = fc.array(dieFaceArb, { minLength: 5, maxLength: 5 });

function shuffleWithOrder(dice: readonly DieFace[], keys: readonly number[]): DieFace[] {
  return dice
    .map((face, idx) => ({ face, key: keys[idx] ?? 0 }))
    .sort((a, b) => a.key - b.key)
    .map((item) => item.face);
}

describe("rule evaluators & schema contracts", () => {
  it("scores are always non-negative, bounded by theoretical max, and permutation-invariant", () => {
    fc.assert(
      fc.property(
        dice5Arb,
        fc.array(fc.integer(), { minLength: 5, maxLength: 5 }),
        (dice, shuffleKeys) => {
          const shuffled = shuffleWithOrder(dice, shuffleKeys);
          for (const category of YACHT_51_PRESET.categories) {
            const score = evaluateCategoryScore(dice, category, YACHT_51_PRESET.config);
            const shuffledScore = evaluateCategoryScore(shuffled, category, YACHT_51_PRESET.config);
            const maxScore = getCategoryMaxScore(category, YACHT_51_PRESET.config);

            expect(score).toBeGreaterThanOrEqual(0);
            expect(score).toBeLessThanOrEqual(maxScore);
            expect(score).toBe(shuffledScore);
          }
        },
      ),
    );
  });

  it("enforces 51-rule 5-of-a-kind compatibility for Full House, 4 of a Kind, and Yacht", () => {
    const fourKind = YACHT_51_PRESET.categories.find((c) => c.id === "four_of_a_kind");
    const fullHouse = YACHT_51_PRESET.categories.find((c) => c.id === "full_house");
    const yacht = YACHT_51_PRESET.categories.find((c) => c.id === "yacht");
    expect(fourKind && fullHouse && yacht).toBeDefined();
    if (!fourKind || !fullHouse || !yacht) return;

    fc.assert(
      fc.property(dieFaceArb, (face) => {
        const fiveSame: readonly DieFace[] = [face, face, face, face, face];
        const total = sumDice(fiveSame);

        expect(evaluateCategoryScore(fiveSame, fourKind, YACHT_51_PRESET.config)).toBe(total);
        expect(evaluateCategoryScore(fiveSame, fullHouse, YACHT_51_PRESET.config)).toBe(total);
        expect(evaluateCategoryScore(fiveSame, yacht, YACHT_51_PRESET.config)).toBe(50);
      }),
    );
  });

  it("disallows 5-of-a-kind as Full House when config.allowFiveOfAKindAsFullHouse is false", () => {
    const fullHouse = YACHT_51_PRESET.categories.find((c) => c.id === "full_house");
    expect(fullHouse).toBeDefined();
    if (!fullHouse) return;

    const strictConfig = {
      ...YACHT_51_PRESET.config,
      allowFiveOfAKindAsFullHouse: false,
    };

    fc.assert(
      fc.property(dieFaceArb, (face) => {
        const fiveSame: readonly DieFace[] = [face, face, face, face, face];
        expect(evaluateCategoryScore(fiveSame, fullHouse, strictConfig)).toBe(0);
      }),
    );
  });

  it("parseRulePreset rejects duplicate category ids or invalid configs cleanly", () => {
    const duplicatePreset = {
      ...YACHT_51_PRESET,
      categories: [YACHT_51_PRESET.categories[0], YACHT_51_PRESET.categories[0]],
    };
    const dupResult = parseRulePreset(duplicatePreset);
    expect(dupResult.isErr()).toBe(true);
    if (dupResult.isErr()) {
      expect(dupResult.error.type).toBe("InvalidRulePreset");
    }

    const emptyResult = parseRulePreset({ ...YACHT_51_PRESET, categories: [] });
    expect(emptyResult.isErr()).toBe(true);
  });
});
