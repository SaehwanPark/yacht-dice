import { evaluateTurnScore } from "./rules/evaluators.ts";
import type { CategoryDefinition, RulePreset } from "./rules/schema.ts";
import type { GameState, PlayerState } from "./state.ts";

/** Aggregated score totals for a player's scorecard. */
export interface PlayerScoreBreakdown {
  readonly upperSum: number;
  readonly upperBonus: number;
  readonly lowerSum: number;
  readonly yachtBonusPoints: number;
  readonly total: number;
}

/** Ranked standing entry for live scoreboard or final GameOver screen. */
export interface PlayerStanding {
  readonly playerIndex: number;
  readonly player: PlayerState;
  readonly breakdown: PlayerScoreBreakdown;
  readonly rank: number;
}

/** Computes upper sum, upper bonus, lower sum, yacht bonus, and grand total. */
export function getPlayerScoreBreakdown(
  player: PlayerState,
  rule: RulePreset,
): PlayerScoreBreakdown {
  let upperSum = 0;
  let lowerSum = 0;

  for (const category of rule.categories) {
    const score = player.scoreSheet.scores[category.id];
    if (score === undefined) continue;
    if (category.section === "upper") {
      upperSum += score;
    } else {
      lowerSum += score;
    }
  }

  const upperBonus = upperSum >= rule.config.upperBonusThreshold ? rule.config.upperBonusPoints : 0;
  const yachtBonusPoints = player.scoreSheet.yachtBonusCount * rule.config.yachtBonusPoints;

  return {
    upperSum,
    upperBonus,
    lowerSum,
    yachtBonusPoints,
    total: upperSum + upperBonus + lowerSum + yachtBonusPoints,
  };
}

/** Returns the active player during non-terminal phases. */
export function getActivePlayer(state: GameState): PlayerState | undefined {
  if (state.phase.kind === "GameOver") {
    return undefined;
  }
  return state.players[state.phase.activePlayerIndex];
}

/** Lists categories not yet scored by the given player. */
export function getOpenCategories(
  player: PlayerState,
  rule: RulePreset,
): readonly CategoryDefinition[] {
  return rule.categories.filter((category) => player.scoreSheet.scores[category.id] === undefined);
}

/**
 * Computes preview points for every open category given the current dice.
 * Returns an empty record when no dice have been rolled yet (`WaitingRoll` or `GameOver`).
 */
export function getScorePreview(state: GameState): Readonly<Record<string, number>> {
  if (state.phase.kind === "WaitingRoll" || state.phase.kind === "GameOver") {
    return {};
  }
  const activePlayer = state.players[state.phase.activePlayerIndex];
  if (!activePlayer) {
    return {};
  }

  const preview: Record<string, number> = {};
  for (const category of state.rule.categories) {
    if (activePlayer.scoreSheet.scores[category.id] !== undefined) {
      continue;
    }
    const { points } = evaluateTurnScore({
      dice: state.phase.dice,
      category,
      rule: state.rule,
      existingScores: activePlayer.scoreSheet.scores,
    });
    preview[category.id] = points;
  }
  return preview;
}

/** Computes sorted standings (highest total first) with tie-aware ranks. */
export function getStandings(state: GameState): readonly PlayerStanding[] {
  const entries = state.players.map((player, playerIndex) => ({
    playerIndex,
    player,
    breakdown: getPlayerScoreBreakdown(player, state.rule),
  }));

  entries.sort((a, b) => b.breakdown.total - a.breakdown.total);

  let currentRank = 1;
  return entries.map((entry, idx) => {
    const prev = idx > 0 ? entries[idx - 1] : undefined;
    if (prev && entry.breakdown.total < prev.breakdown.total) {
      currentRank = idx + 1;
    }
    return {
      ...entry,
      rank: currentRank,
    };
  });
}

/** Computes winner player indices from final player totals. */
export function computeWinnerIndices(
  players: readonly PlayerState[],
  rule: RulePreset,
): readonly number[] {
  let bestScore = -1;
  let winners: number[] = [];

  for (const [index, player] of players.entries()) {
    const { total } = getPlayerScoreBreakdown(player, rule);
    if (total > bestScore) {
      bestScore = total;
      winners = [index];
    } else if (total === bestScore) {
      winners.push(index);
    }
  }
  return winners;
}
