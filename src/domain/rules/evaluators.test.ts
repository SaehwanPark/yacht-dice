import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type DieFace, sumDice } from "../dice.ts";
import { evaluateCategoryScore, evaluateTurnScore, getCategoryMaxScore } from "./evaluators.ts";
import { BUILT_IN_RULE_PRESETS, CLASSIC_YAHTZEE_PRESET, YACHT_51_PRESET } from "./presets/index.ts";
import { parseRulePreset } from "./schema.ts";

const dieFaceArb = fc.integer({ min: 1, max: 6 }) as fc.Arbitrary<DieFace>;
const dice5Arb = fc.array(dieFaceArb, { minLength: 5, maxLength: 5 });
const presetArb = fc.constantFrom(...BUILT_IN_RULE_PRESETS);

function shuffleWithOrder(dice: readonly DieFace[], keys: readonly number[]): DieFace[] {
  return dice
    .map((face, idx) => ({ face, key: keys[idx] ?? 0 }))
    .sort((a, b) => a.key - b.key)
    .map((item) => item.face);
}

describe("rule evaluators & schema contracts", () => {
  it("scores are non-negative, bounded by max, and permutation-invariant across all presets", () => {
    fc.assert(
      fc.property(
        presetArb,
        dice5Arb,
        fc.array(fc.integer(), { minLength: 5, maxLength: 5 }),
        (preset, dice, shuffleKeys) => {
          const shuffled = shuffleWithOrder(dice, shuffleKeys);
          for (const category of preset.categories) {
            const score = evaluateCategoryScore(dice, category, preset.config);
            const shuffledScore = evaluateCategoryScore(shuffled, category, preset.config);
            const maxScore = getCategoryMaxScore(category, preset.config);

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

  it("enforces Classic Yahtzee fixed Full House, +100 Yahtzee Bonus, and Joker scoring", () => {
    const fullHouse = CLASSIC_YAHTZEE_PRESET.categories.find((c) => c.id === "full_house");
    const largeStraight = CLASSIC_YAHTZEE_PRESET.categories.find((c) => c.id === "large_straight");
    expect(fullHouse && largeStraight).toBeDefined();
    if (!fullHouse || !largeStraight) return;

    fc.assert(
      fc.property(dieFaceArb, (face) => {
        const fiveSame: readonly DieFace[] = [face, face, face, face, face];
        // Without existing Yahtzee (>0), strict Full House does not accept 5-of-a-kind
        expect(evaluateCategoryScore(fiveSame, fullHouse, CLASSIC_YAHTZEE_PRESET.config)).toBe(0);

        // With Yahtzee already scored (50), Joker + Yahtzee Bonus apply
        const bonusFullHouse = evaluateTurnScore({
          dice: fiveSame,
          category: fullHouse,
          rule: CLASSIC_YAHTZEE_PRESET,
          existingScores: { yahtzee: 50 },
        });
        expect(bonusFullHouse).toEqual({ points: 25, awardsYachtBonus: true });

        const bonusStraight = evaluateTurnScore({
          dice: fiveSame,
          category: largeStraight,
          rule: CLASSIC_YAHTZEE_PRESET,
          existingScores: { yahtzee: 50 },
        });
        expect(bonusStraight).toEqual({ points: 40, awardsYachtBonus: true });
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
