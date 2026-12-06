import {
  type DiceSet,
  evaluateTurnScore,
  getCategoryMaxScore,
  type PlayerState,
  type RuleConfig,
  type RulePreset,
} from "../domain/index.ts";
import type { CategoryDefinition } from "../domain/rules/schema.ts";
import type { PersonalityProfile } from "./personalities.ts";

/** Result of evaluating immediate category scoring options for a fixed DiceSet. */
export interface BestCategoryPick {
  readonly category: CategoryDefinition;
  readonly points: number;
  readonly utility: number;
  readonly isYacht: boolean;
}

const UPPER_FACE_EXPECTED_COUNT = 0.42;

/** Estimates the baseline opportunity cost of consuming an open category. */
export function estimateCategoryReserveValue(
  category: CategoryDefinition,
  config: RuleConfig,
): number {
  const maxScore = getCategoryMaxScore(category, config);
  switch (category.condition.kind) {
    case "exact_face":
      return category.condition.face * config.diceCount * UPPER_FACE_EXPECTED_COUNT;
    case "any":
      return config.diceCount * 3.8;
    case "n_of_a_kind":
      return category.condition.n >= config.diceCount ? maxScore * 0.12 : 13;
    case "full_house":
      return category.scoring.kind === "fixed_points" ? maxScore * 0.5 : 15;
    case "straight":
      return category.condition.length >= config.diceCount ? maxScore * 0.3 : maxScore * 0.42;
  }
}

function computeUpperSectionAdjustment(params: {
  readonly category: CategoryDefinition;
  readonly points: number;
  readonly upperSum: number;
  readonly config: RuleConfig;
  readonly profile: PersonalityProfile;
}): number {
  const { category, points, upperSum, config, profile } = params;
  if (category.section !== "upper" || upperSum >= config.upperBonusThreshold) {
    return 0;
  }
  if (category.condition.kind !== "exact_face") {
    return 0;
  }

  const face = category.condition.face;
  const count = points / face;
  const bonusScale =
    config.upperBonusThreshold > 0 ? config.upperBonusPoints / config.upperBonusThreshold : 0;
  let adjustment = points * bonusScale * (profile.upperBonusWeight - 1);

  if (count >= 3) {
    adjustment += profile.upperTripletBonus * (count >= 4 ? 1.5 : 1);
  } else if (face >= 3 && count <= 2) {
    adjustment -= (profile.upperBonusWeight - 0.6) * face * 1.1;
  }

  if (upperSum + points >= config.upperBonusThreshold) {
    adjustment += config.upperBonusPoints * 0.8 * profile.upperBonusWeight;
  }
  return adjustment;
}

function isHighCeilingCategory(category: CategoryDefinition, diceCount: number): boolean {
  if (category.isYachtBonusTrigger === true) return true;
  if (category.condition.kind === "n_of_a_kind" && category.condition.n >= diceCount) return true;
  if (category.condition.kind === "straight" && category.condition.length >= diceCount) return true;
  return category.scoring.kind === "fixed_points" && category.scoring.points >= 30;
}

/** Computes personality-weighted utility of scoring `category` with `dice`. */
export function computeCategoryUtility(params: {
  readonly dice: DiceSet;
  readonly category: CategoryDefinition;
  readonly rule: RulePreset;
  readonly player: PlayerState;
  readonly upperSum: number;
  readonly profile: PersonalityProfile;
}): { readonly points: number; readonly utility: number } {
  const { points, awardsYachtBonus } = evaluateTurnScore({
    dice: params.dice,
    category: params.category,
    rule: params.rule,
    existingScores: params.player.scoreSheet.scores,
  });

  const totalPoints = points + (awardsYachtBonus ? params.rule.config.yachtBonusPoints : 0);
  const isHighCeiling = isHighCeilingCategory(params.category, params.rule.config.diceCount);

  let weightedScore = totalPoints * params.profile.evWeight;
  if (isHighCeiling && totalPoints > 0) {
    weightedScore *= params.profile.highCeilingMultiplier;
  }

  const upperAdj = computeUpperSectionAdjustment({
    category: params.category,
    points,
    upperSum: params.upperSum,
    config: params.rule.config,
    profile: params.profile,
  });

  const zeroPenalty = totalPoints === 0 ? params.profile.zeroPenalty : 0;
  const reserveCost =
    params.profile.sacrificeWeight *
    estimateCategoryReserveValue(params.category, params.rule.config);

  return {
    points: totalPoints,
    utility: weightedScore + upperAdj - zeroPenalty - reserveCost,
  };
}

/** Picks the highest-utility open category for a finished roll. */
export function pickBestCategory(params: {
  readonly dice: DiceSet;
  readonly rule: RulePreset;
  readonly player: PlayerState;
  readonly openCategories: readonly CategoryDefinition[];
  readonly profile: PersonalityProfile;
  readonly isYachtRoll: boolean;
}): BestCategoryPick | undefined {
  let upperSum = 0;
  for (const cat of params.rule.categories) {
    if (cat.section === "upper") {
      upperSum += params.player.scoreSheet.scores[cat.id] ?? 0;
    }
  }

  let best: BestCategoryPick | undefined;
  for (const category of params.openCategories) {
    const { points, utility } = computeCategoryUtility({
      dice: params.dice,
      category,
      rule: params.rule,
      player: params.player,
      upperSum,
      profile: params.profile,
    });
    if (!best || utility > best.utility) {
      best = { category, points, utility, isYacht: params.isYachtRoll };
    }
  }
  return best;
}
