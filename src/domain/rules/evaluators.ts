import { createFaceHistogram, type DiceSet, type FaceHistogram, sumDice } from "../dice.ts";
import { exhaustiveCheck } from "../errors.ts";
import type { CategoryDefinition, RuleConfig, RulePreset } from "./schema.ts";

function hasLongestStraightAtLeast(histogram: FaceHistogram, requiredLength: number): boolean {
  let run = 0;
  for (const count of histogram) {
    if (count > 0) {
      run += 1;
      if (run >= requiredLength) {
        return true;
      }
    } else {
      run = 0;
    }
  }
  return false;
}

function matchesNOfAKind(params: {
  readonly histogram: FaceHistogram;
  readonly n: number;
  readonly diceCount: number;
  readonly allowFiveAsFour: boolean;
}): boolean {
  const maxCount = Math.max(...params.histogram);
  if (maxCount < params.n) {
    return false;
  }
  if (params.n === 4 && !params.allowFiveAsFour && maxCount >= params.diceCount) {
    return false;
  }
  return true;
}

function matchesFullHouse(histogram: FaceHistogram, allowFiveOfAKindAsFullHouse: boolean): boolean {
  let hasThree = false;
  let hasTwo = false;
  let hasFiveOrMore = false;

  for (const count of histogram) {
    if (count === 3) hasThree = true;
    if (count === 2) hasTwo = true;
    if (count >= 5) hasFiveOrMore = true;
  }

  return (hasThree && hasTwo) || (allowFiveOfAKindAsFullHouse && hasFiveOrMore);
}

/** Checks whether a roll satisfies a category's declarative condition. */
export function matchesCondition(params: {
  readonly dice: DiceSet;
  readonly histogram: FaceHistogram;
  readonly category: CategoryDefinition;
  readonly config: RuleConfig;
}): boolean {
  const { condition } = params.category;
  switch (condition.kind) {
    case "exact_face":
    case "any":
      return true;
    case "n_of_a_kind":
      return matchesNOfAKind({
        histogram: params.histogram,
        n: condition.n,
        diceCount: params.config.diceCount,
        allowFiveAsFour: params.config.allowFiveOfAKindAsFourOfAKind,
      });
    case "full_house":
      return matchesFullHouse(params.histogram, params.config.allowFiveOfAKindAsFullHouse);
    case "straight":
      return hasLongestStraightAtLeast(params.histogram, condition.length);
    default:
      return exhaustiveCheck(condition);
  }
}

function computePoints(params: {
  readonly dice: DiceSet;
  readonly histogram: FaceHistogram;
  readonly category: CategoryDefinition;
}): number {
  const { scoring, condition } = params.category;
  switch (scoring.kind) {
    case "sum_all":
      return sumDice(params.dice);
    case "fixed_points":
      return scoring.points;
    case "sum_matching":
      if (condition.kind === "exact_face") {
        const count = params.histogram[condition.face - 1] ?? 0;
        return condition.face * count;
      }
      return sumDice(params.dice);
    default:
      return exhaustiveCheck(scoring);
  }
}

/**
 * Purely evaluates a category score against a DiceSet and RuleConfig.
 * Order-independent and non-negative by construction.
 */
export function evaluateCategoryScore(
  dice: DiceSet,
  category: CategoryDefinition,
  config: RuleConfig,
): number {
  const histogram = createFaceHistogram(dice);
  if (!matchesCondition({ dice, histogram, category, config })) {
    return 0;
  }
  return computePoints({ dice, histogram, category });
}

/** Computes the theoretical maximum score achievable in a single turn for a category. */
export function getCategoryMaxScore(category: CategoryDefinition, config: RuleConfig): number {
  const { scoring, condition } = category;
  switch (scoring.kind) {
    case "fixed_points":
      return scoring.points;
    case "sum_all":
      return config.diceCount * 6;
    case "sum_matching":
      if (condition.kind === "exact_face") {
        return condition.face * config.diceCount;
      }
      return config.diceCount * 6;
    default:
      return exhaustiveCheck(scoring);
  }
}

/** Checks if all dice show the identical face (a Yacht roll). */
export function isAllSameFace(dice: DiceSet): boolean {
  const first = dice[0];
  if (first === undefined || dice.length === 0) return false;
  return dice.every((face) => face === first);
}

/** Finds the category designated as the Yacht/Yahtzee bonus trigger in a preset. */
export function findYachtTriggerCategory(rule: RulePreset): CategoryDefinition | undefined {
  return (
    rule.categories.find((cat) => cat.isYachtBonusTrigger === true) ??
    rule.categories.find(
      (cat) => cat.condition.kind === "n_of_a_kind" && cat.condition.n === rule.config.diceCount,
    )
  );
}

/**
 * Evaluates category score in turn context, applying metadata-driven Yacht bonus
 * and Joker scoring rules when the Yacht category was previously scored > 0.
 */
export function evaluateTurnScore(params: {
  readonly dice: DiceSet;
  readonly category: CategoryDefinition;
  readonly rule: RulePreset;
  readonly existingScores: Readonly<Record<string, number>>;
}): { readonly points: number; readonly awardsYachtBonus: boolean } {
  const yachtCategory = findYachtTriggerCategory(params.rule);
  const yachtScore = yachtCategory ? params.existingScores[yachtCategory.id] : undefined;
  const isBonusYachtRoll =
    yachtCategory !== undefined &&
    yachtScore !== undefined &&
    yachtScore > 0 &&
    isAllSameFace(params.dice);

  const awardsYachtBonus = isBonusYachtRoll && params.rule.config.yachtBonusPoints > 0;
  if (isBonusYachtRoll && params.rule.config.enableJokerRule) {
    const histogram = createFaceHistogram(params.dice);
    return {
      points: computePoints({ dice: params.dice, histogram, category: params.category }),
      awardsYachtBonus,
    };
  }

  return {
    points: evaluateCategoryScore(params.dice, params.category, params.rule.config),
    awardsYachtBonus,
  };
}
