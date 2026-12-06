import { uniformInt } from "pure-rand/distribution/uniformInt";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import {
  createFaceHistogram,
  type DiceSet,
  type DieFace,
  evaluateTurnScore,
  type GameState,
  getCategoryMaxScore,
  getOpenCategories,
  isAllSameFace,
  type KeepMask,
  type PlayerState,
  type RuleConfig,
  type RulePreset,
} from "../domain/index.ts";
import type { CategoryDefinition } from "../domain/rules/schema.ts";
import type { PersonalityProfile } from "./personalities.ts";

/** Summary statistics for evaluating a candidate KeepMask or immediate score. */
export interface CandidateEvaluation {
  readonly keepMask: KeepMask;
  readonly unkeptCount: number;
  readonly expectedUtility: number;
  readonly meanScore: number;
  readonly stdDev: number;
  readonly yachtProbability: number;
}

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
}): BestCategoryPick | undefined {
  let upperSum = 0;
  for (const cat of params.rule.categories) {
    if (cat.section === "upper") {
      upperSum += params.player.scoreSheet.scores[cat.id] ?? 0;
    }
  }

  let best: BestCategoryPick | undefined;
  const yachtRoll = isAllSameFace(params.dice);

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
      best = { category, points, utility, isYacht: yachtRoll };
    }
  }
  return best;
}

function buildMaskCandidates(dice: DiceSet): readonly {
  readonly keepMask: KeepMask;
  readonly keptFaces: readonly DieFace[];
  readonly unkeptCount: number;
}[] {
  const count = dice.length;
  const totalMasks = 1 << count;
  const seen = new Set<string>();
  const candidates: Array<{
    keepMask: KeepMask;
    keptFaces: DieFace[];
    unkeptCount: number;
  }> = [];

  for (let bitmask = 0; bitmask < totalMasks; bitmask += 1) {
    const keepMask: boolean[] = [];
    const keptFaces: DieFace[] = [];
    for (let i = 0; i < count; i += 1) {
      const keep = (bitmask & (1 << i)) !== 0;
      keepMask.push(keep);
      const face = dice[i];
      if (keep && face !== undefined) keptFaces.push(face);
    }
    const key = [...keptFaces].sort((a, b) => a - b).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({ keepMask, keptFaces, unkeptCount: count - keptFaces.length });
  }
  return candidates;
}

function findMostFrequentFace(dice: DiceSet): { readonly face: DieFace; readonly count: number } {
  const hist = createFaceHistogram(dice);
  let bestFace: DieFace = 6;
  let bestFreq = 0;
  for (let f = 1; f <= 6; f += 1) {
    const freq = hist[f - 1] ?? 0;
    if (freq > bestFreq || (freq === bestFreq && f > bestFace)) {
      bestFreq = freq;
      bestFace = f as DieFace;
    }
  }
  return { face: bestFace, count: bestFreq };
}

function greedyExtendKeptFaces(
  dice: DiceSet,
  baseKeptCount: number,
  openCategories: readonly CategoryDefinition[],
): readonly DieFace[] {
  if (baseKeptCount === 0) {
    const { face, count } = findMostFrequentFace(dice);
    return count >= 2 ? Array.from({ length: count }, () => face) : [];
  }

  const wantsStraight = openCategories.some((c) => c.condition.kind === "straight");
  if (wantsStraight && new Set(dice).size >= 4) {
    return [...new Set(dice)].sort((a, b) => a - b).slice(0, 4);
  }

  const { face, count } = findMostFrequentFace(dice);
  return Array.from({ length: count }, () => face);
}

function simulateRollout(params: {
  readonly keptFaces: readonly DieFace[];
  readonly diceCount: number;
  readonly rollsRemaining: number;
  readonly rng: RandomGenerator;
  readonly openCategories: readonly CategoryDefinition[];
}): DiceSet {
  let currentKept = params.keptFaces;
  const rolls = Math.max(1, params.rollsRemaining);

  let rolled: DieFace[] = [];
  for (let step = 0; step < rolls; step += 1) {
    const needed = params.diceCount - currentKept.length;
    rolled = [...currentKept];
    for (let i = 0; i < needed; i += 1) {
      rolled.push(uniformInt(params.rng, 1, 6) as DieFace);
    }
    if (step + 1 < rolls) {
      currentKept = greedyExtendKeptFaces(rolled, currentKept.length, params.openCategories);
    }
  }
  return rolled;
}

function sampleCandidateOutcomes(params: {
  readonly keptFaces: readonly DieFace[];
  readonly unkeptCount: number;
  readonly diceCount: number;
  readonly rollsRemaining: number;
  readonly simulationCount: number;
  readonly openCategories: readonly CategoryDefinition[];
  readonly rng: RandomGenerator;
}): DiceSet[] {
  if (params.unkeptCount === 0) {
    return [params.keptFaces];
  }
  if (params.unkeptCount === 1 && params.rollsRemaining === 1) {
    return [1, 2, 3, 4, 5, 6].map((f) => [...params.keptFaces, f as DieFace]);
  }
  const outcomes: DiceSet[] = [];
  for (let s = 0; s < params.simulationCount; s += 1) {
    outcomes.push(
      simulateRollout({
        keptFaces: params.keptFaces,
        diceCount: params.diceCount,
        rollsRemaining: params.rollsRemaining,
        rng: params.rng,
        openCategories: params.openCategories,
      }),
    );
  }
  return outcomes;
}

function evaluateCandidateMask(params: {
  readonly candidate: {
    readonly keepMask: KeepMask;
    readonly keptFaces: readonly DieFace[];
    readonly unkeptCount: number;
  };
  readonly state: GameState;
  readonly player: PlayerState;
  readonly openCategories: readonly CategoryDefinition[];
  readonly profile: PersonalityProfile;
  readonly rollsRemaining: number;
  readonly rng: RandomGenerator;
}): CandidateEvaluation {
  const { candidate, state, player, openCategories, profile, rollsRemaining, rng } = params;
  const outcomes = sampleCandidateOutcomes({
    keptFaces: candidate.keptFaces,
    unkeptCount: candidate.unkeptCount,
    diceCount: state.rule.config.diceCount,
    rollsRemaining,
    simulationCount: profile.simulationCount,
    openCategories,
    rng,
  });

  let sumUtility = 0;
  let sumUtilitySq = 0;
  let sumScore = 0;
  let yachtHits = 0;
  for (const dice of outcomes) {
    const pick = pickBestCategory({ dice, rule: state.rule, player, openCategories, profile });
    const u = pick?.utility ?? 0;
    sumUtility += u;
    sumUtilitySq += u * u;
    sumScore += pick?.points ?? 0;
    if (pick?.isYacht) yachtHits += 1;
  }

  const n = Math.max(1, outcomes.length);
  const meanUtility = sumUtility / n;
  const stdDev = Math.sqrt(Math.max(0, sumUtilitySq / n - meanUtility * meanUtility));
  return {
    keepMask: candidate.keepMask,
    unkeptCount: candidate.unkeptCount,
    expectedUtility: meanUtility + profile.varianceWeight * stdDev,
    meanScore: sumScore / n,
    stdDev,
    yachtProbability: yachtHits / n,
  };
}

/** Evaluates all unique KeepMasks in `ChoosingKeep` and returns them sorted best-first. */
export function evaluateKeepCandidates(params: {
  readonly state: GameState;
  readonly dice: DiceSet;
  readonly rollsRemaining: number;
  readonly profile: PersonalityProfile;
  readonly rng: RandomGenerator;
}): { readonly evaluations: readonly CandidateEvaluation[]; readonly nextRng: RandomGenerator } {
  if (params.state.phase.kind === "GameOver") {
    return { evaluations: [], nextRng: params.rng };
  }
  const player = params.state.players[params.state.phase.activePlayerIndex];
  if (!player) {
    return { evaluations: [], nextRng: params.rng };
  }

  const openCategories = getOpenCategories(player, params.state.rule);
  const candidates = buildMaskCandidates(params.dice);
  const nextRng = params.rng.clone();

  const evaluations = candidates.map((candidate) =>
    evaluateCandidateMask({
      candidate,
      state: params.state,
      player,
      openCategories,
      profile: params.profile,
      rollsRemaining: params.rollsRemaining,
      rng: nextRng,
    }),
  );

  evaluations.sort((a, b) => b.expectedUtility - a.expectedUtility);
  return { evaluations, nextRng };
}
