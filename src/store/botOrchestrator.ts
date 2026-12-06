import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import {
  type BotAction,
  decideBotAction,
  getBotReaction,
  getPersonalityProfile,
} from "../bot/index.ts";
import {
  type GameState,
  getPlayerScoreBreakdown,
  isAllSameFace,
  rollDice,
  scoreCategory,
  setKeepMask,
} from "../domain/index.ts";
import type { DiceVisualPort, SoundPort } from "../ports/index.ts";
import type { BotTempo, ScoreFlash, YachtGameStore } from "./gameStore.ts";

export type StoreGet = () => YachtGameStore;
export type StoreSet = (partial: Partial<YachtGameStore>) => void;

export interface OrchestratorPorts {
  readonly diceVisual: DiceVisualPort;
  readonly sound: SoundPort;
  readonly getRng: () => RandomGenerator;
  readonly setRng: (next: RandomGenerator) => void;
  readonly getToken: () => number;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getStepDelayMs(tempo: BotTempo, skip3D: boolean): number {
  if (skip3D) {
    return tempo === 3 ? 65 : tempo === 2 ? 140 : 280;
  }
  return tempo === 3 ? 160 : tempo === 2 ? 340 : 650;
}

export function formatScoreFlash(params: {
  readonly stateBefore: GameState;
  readonly stateAfter: GameState;
  readonly categoryId: string;
  readonly points: number;
  readonly awardsYachtBonus: boolean;
}): ScoreFlash | null {
  if (params.stateBefore.phase.kind === "GameOver") return null;
  const idx = params.stateBefore.phase.activePlayerIndex;
  const playerBefore = params.stateBefore.players[idx];
  const playerAfter = params.stateAfter.players[idx];
  const category = params.stateBefore.rule.categories.find((c) => c.id === params.categoryId);
  if (!playerBefore || !playerAfter || !category) return null;

  const isYacht =
    params.awardsYachtBonus ||
    (params.stateBefore.phase.kind !== "WaitingRoll" &&
      isAllSameFace(params.stateBefore.phase.dice) &&
      category.isYachtBonusTrigger === true);

  const bonusBefore = getPlayerScoreBreakdown(playerBefore, params.stateBefore.rule).upperBonus;
  const bonusAfter = getPlayerScoreBreakdown(playerAfter, params.stateAfter.rule).upperBonus;
  const reaction =
    playerBefore.controller.kind === "bot"
      ? getBotReaction({
          personalityId: playerBefore.controller.personalityId,
          points: params.points,
          isYacht,
          isUpperBonusUnlocked: bonusBefore === 0 && bonusAfter > 0,
        })
      : null;

  return {
    playerId: playerBefore.id,
    playerName: playerBefore.name,
    categoryLabel: category.labelKo,
    points: params.points,
    isYacht,
    reaction,
  };
}

export async function performVisualRoll(params: {
  readonly outcomes: readonly (1 | 2 | 3 | 4 | 5 | 6)[];
  readonly skip3D: boolean;
  readonly ports: OrchestratorPorts;
}): Promise<void> {
  if (params.skip3D) return;
  try {
    params.ports.sound.playCupShake();
    params.ports.sound.playDiceRollCollision(params.outcomes.length);
  } catch {
    // Audio errors must not abort the visual roll.
  }
  await params.ports.diceVisual.rollPredetermined(params.outcomes);
}

async function executeBotRollStep(params: {
  readonly state: GameState;
  readonly action: Extract<BotAction, { type: "RollDice" | "RerollWithKeepMask" }>;
  readonly profileName: string;
  readonly playerName: string;
  readonly token: number;
  readonly ports: OrchestratorPorts;
  readonly getState: StoreGet;
  readonly setState: StoreSet;
}): Promise<boolean> {
  const baseState =
    params.action.type === "RerollWithKeepMask"
      ? setKeepMask(params.state, params.action.keepMask).unwrapOr(params.state)
      : params.state;
  const rolled = rollDice(baseState, params.ports.getRng());
  if (rolled.isErr()) return false;

  const { skipBot3D, botTempo } = params.getState();
  const verb =
    params.action.type === "RollDice" ? "주사위를 굴립니다..." : "남은 주사위를 재굴림합니다...";
  params.setState({
    gameState: baseState,
    isRollingVisual: !skipBot3D,
    statusMessage: `${params.playerName} (${params.profileName}): ${verb}`,
  });

  try {
    await performVisualRoll({
      outcomes: rolled.value.rolledOutcomes,
      skip3D: skipBot3D,
      ports: params.ports,
    });
  } catch {
    // Recover visual rolling lock if 3D playback throws.
  }
  if (params.token !== params.ports.getToken()) return false;
  params.ports.setRng(rolled.value.nextRng);
  params.setState({ gameState: rolled.value.state, isRollingVisual: false });
  await sleep(getStepDelayMs(botTempo, skipBot3D));
  return params.token === params.ports.getToken();
}

async function executeBotScoreStep(params: {
  readonly state: GameState;
  readonly categoryId: string;
  readonly token: number;
  readonly ports: OrchestratorPorts;
  readonly getState: StoreGet;
  readonly setState: StoreSet;
}): Promise<boolean> {
  const scored = scoreCategory(params.state, params.categoryId);
  if (scored.isErr()) return false;

  const flash = formatScoreFlash({
    stateBefore: params.state,
    stateAfter: scored.value.state,
    categoryId: params.categoryId,
    points: scored.value.points,
    awardsYachtBonus: scored.value.awardsYachtBonus,
  });
  try {
    if (flash?.isYacht) params.ports.sound.playYachtCelebration();
    else params.ports.sound.playScoreEntry(scored.value.points);
  } catch {
    // Ignore audio errors during bot score entry.
  }

  params.ports.diceVisual.clear();
  params.setState({
    gameState: scored.value.state,
    lastScoreFlash: flash,
    statusMessage: flash
      ? `${flash.playerName}: ${flash.categoryLabel} ${flash.points}점 기입`
      : null,
  });
  await sleep(getStepDelayMs(params.getState().botTempo, params.getState().skipBot3D));
  return params.token === params.ports.getToken();
}

/** Runs sequential bot turns until a human turn or `GameOver` is reached. */
export async function runBotLoop(params: {
  readonly token: number;
  readonly ports: OrchestratorPorts;
  readonly getState: StoreGet;
  readonly setState: StoreSet;
}): Promise<void> {
  while (params.token === params.ports.getToken()) {
    const state = params.getState().gameState;
    if (!state || state.phase.kind === "GameOver") break;
    const active = state.players[state.phase.activePlayerIndex];
    if (active?.controller.kind !== "bot") break;

    const decision = decideBotAction(state, params.ports.getRng());
    if (decision.isErr()) break;
    params.ports.setRng(decision.value.nextRng);

    const profileName = getPersonalityProfile(active.controller.personalityId).nameKo;
    const { action } = decision.value;
    const ok =
      action.type === "ScoreCategory"
        ? await executeBotScoreStep({
            state,
            categoryId: action.categoryId,
            token: params.token,
            ports: params.ports,
            getState: params.getState,
            setState: params.setState,
          })
        : await executeBotRollStep({
            state,
            action,
            profileName,
            playerName: active.name,
            token: params.token,
            ports: params.ports,
            getState: params.getState,
            setState: params.setState,
          });
    if (!ok) break;
  }
}
