import { uniformInt } from "pure-rand/distribution/uniformInt";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import {
  createFaceHistogram,
  type DiceSet,
  type DieFace,
  type GameState,
  getOpenCategories,
  isAllSameFace,
  type KeepMask,
  type PlayerState,
} from "../domain/index.ts";
import type { CategoryDefinition } from "../domain/rules/schema.ts";
import type { PersonalityProfile } from "./personalities.ts";
import { pickBestCategory } from "./utility.ts";

export { type BestCategoryPick, pickBestCategory } from "./utility.ts";

/** Summary statistics for evaluating a candidate KeepMask or immediate score. */
export interface CandidateEvaluation {
  readonly keepMask: KeepMask;
  readonly unkeptCount: number;
  readonly expectedUtility: number;
  readonly meanScore: number;
  readonly stdDev: number;
  readonly yachtProbability: number;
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
    const pick = pickBestCategory({
      dice,
      rule: state.rule,
      player,
      openCategories,
      profile,
      isYachtRoll: isAllSameFace(dice),
    });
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
