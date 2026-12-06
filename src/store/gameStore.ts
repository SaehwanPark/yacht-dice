import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import { create } from "zustand";
import { DiceBoxThreeJsAdapter, HowlerSoundAdapter } from "../adapters/index.ts";
import { type BotAction, decideBotAction, getPersonalityProfile } from "../bot/index.ts";
import {
  createGame,
  type GameState,
  isAllSameFace,
  type PlayerConfig,
  type RulePreset,
  rollDice,
  scoreCategory,
  setKeepMask,
  toggleKeep,
  YACHT_51_PRESET,
} from "../domain/index.ts";
import type { DiceVisualPort, SoundPort } from "../ports/index.ts";

export type BotTempo = 1 | 2 | 3;

export interface BotSetupSlot {
  readonly id: string;
  readonly name: string;
  readonly personalityId: string;
}

export interface MatchSetupConfig {
  readonly humanName: string;
  readonly rule: RulePreset;
  readonly bots: readonly BotSetupSlot[];
  readonly seed?: number;
}

export interface ScoreFlash {
  readonly playerId: string;
  readonly playerName: string;
  readonly categoryLabel: string;
  readonly points: number;
  readonly isYacht: boolean;
}

export interface YachtGameStore {
  readonly gameState: GameState | null;
  readonly lastSetup: MatchSetupConfig | null;
  readonly botTempo: BotTempo;
  readonly skipBot3D: boolean;
  readonly muted: boolean;
  readonly isRollingVisual: boolean;
  readonly statusMessage: string | null;
  readonly lastScoreFlash: ScoreFlash | null;
  readonly errorMessage: string | null;
  mountTray: (selector: string) => Promise<void>;
  unmountTray: () => void;
  startMatch: (config: MatchSetupConfig) => void;
  rematch: () => void;
  resetToSetup: () => void;
  setBotTempo: (tempo: BotTempo) => void;
  setSkipBot3D: (skip: boolean) => void;
  toggleMute: () => void;
  humanRoll: () => Promise<void>;
  humanToggleKeep: (dieIndex: number) => void;
  humanScoreCategory: (categoryId: string) => Promise<void>;
}

const diceVisual: DiceVisualPort = new DiceBoxThreeJsAdapter();
const sound: SoundPort = new HowlerSoundAdapter();
let rngRef: RandomGenerator = xoroshiro128plus(Date.now());
let matchToken = 0;

type StoreGet = () => YachtGameStore;
type StoreSet = (partial: Partial<YachtGameStore>) => void;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getStepDelayMs(tempo: BotTempo, skip3D: boolean): number {
  if (skip3D) {
    return tempo === 3 ? 65 : tempo === 2 ? 140 : 280;
  }
  return tempo === 3 ? 160 : tempo === 2 ? 340 : 650;
}

function buildPlayers(config: MatchSetupConfig): PlayerConfig[] {
  const human: PlayerConfig = {
    id: "human",
    name: config.humanName.trim() || "플레이어",
    controller: { kind: "human" },
  };
  const bots: PlayerConfig[] = config.bots.map((bot, idx) => ({
    id: bot.id || `bot-${idx + 1}`,
    name: bot.name.trim() || `봇 ${idx + 1}`,
    controller: { kind: "bot", personalityId: bot.personalityId },
  }));
  return [human, ...bots];
}

function formatScoreFlash(params: {
  readonly stateBefore: GameState;
  readonly categoryId: string;
  readonly points: number;
  readonly awardsYachtBonus: boolean;
}): ScoreFlash | null {
  if (params.stateBefore.phase.kind === "GameOver") return null;
  const player = params.stateBefore.players[params.stateBefore.phase.activePlayerIndex];
  const category = params.stateBefore.rule.categories.find((c) => c.id === params.categoryId);
  if (!player || !category) return null;

  const isYacht =
    params.awardsYachtBonus ||
    (params.stateBefore.phase.kind !== "WaitingRoll" &&
      isAllSameFace(params.stateBefore.phase.dice) &&
      category.isYachtBonusTrigger === true);

  return {
    playerId: player.id,
    playerName: player.name,
    categoryLabel: category.labelKo,
    points: params.points,
    isYacht,
  };
}

async function performVisualRoll(
  outcomes: readonly (1 | 2 | 3 | 4 | 5 | 6)[],
  skip3D: boolean,
): Promise<void> {
  if (skip3D) return;
  sound.playCupShake();
  sound.playDiceRollCollision(outcomes.length);
  await diceVisual.rollPredetermined(outcomes);
}

async function executeBotRollStep(params: {
  readonly state: GameState;
  readonly action: Extract<BotAction, { type: "RollDice" | "RerollWithKeepMask" }>;
  readonly profileName: string;
  readonly playerName: string;
  readonly token: number;
  readonly getState: StoreGet;
  readonly setState: StoreSet;
}): Promise<boolean> {
  const baseState =
    params.action.type === "RerollWithKeepMask"
      ? setKeepMask(params.state, params.action.keepMask).unwrapOr(params.state)
      : params.state;
  const rolled = rollDice(baseState, rngRef);
  if (rolled.isErr()) return false;

  const { skipBot3D, botTempo } = params.getState();
  const verb =
    params.action.type === "RollDice" ? "주사위를 굴립니다..." : "남은 주사위를 재굴림합니다...";
  params.setState({
    gameState: baseState,
    isRollingVisual: !skipBot3D,
    statusMessage: `${params.playerName} (${params.profileName}): ${verb}`,
  });

  await performVisualRoll(rolled.value.rolledOutcomes, skipBot3D);
  if (params.token !== matchToken) return false;
  rngRef = rolled.value.nextRng;
  params.setState({ gameState: rolled.value.state, isRollingVisual: false });
  await sleep(getStepDelayMs(botTempo, skipBot3D));
  return params.token === matchToken;
}

async function executeBotScoreStep(params: {
  readonly state: GameState;
  readonly categoryId: string;
  readonly token: number;
  readonly getState: StoreGet;
  readonly setState: StoreSet;
}): Promise<boolean> {
  const scored = scoreCategory(params.state, params.categoryId);
  if (scored.isErr()) return false;

  const flash = formatScoreFlash({
    stateBefore: params.state,
    categoryId: params.categoryId,
    points: scored.value.points,
    awardsYachtBonus: scored.value.awardsYachtBonus,
  });
  if (flash?.isYacht) sound.playYachtCelebration();
  else sound.playScoreEntry(scored.value.points);

  diceVisual.clear();
  params.setState({
    gameState: scored.value.state,
    lastScoreFlash: flash,
    statusMessage: flash
      ? `${flash.playerName}: ${flash.categoryLabel} ${flash.points}점 기입`
      : null,
  });
  await sleep(getStepDelayMs(params.getState().botTempo, params.getState().skipBot3D));
  return params.token === matchToken;
}

async function runBotLoop(token: number, getState: StoreGet, setState: StoreSet): Promise<void> {
  while (token === matchToken) {
    const state = getState().gameState;
    if (!state || state.phase.kind === "GameOver") break;
    const active = state.players[state.phase.activePlayerIndex];
    if (active?.controller.kind !== "bot") break;

    const decision = decideBotAction(state, rngRef);
    if (decision.isErr()) break;
    rngRef = decision.value.nextRng;

    const profileName = getPersonalityProfile(active.controller.personalityId).nameKo;
    const { action } = decision.value;
    const ok =
      action.type === "ScoreCategory"
        ? await executeBotScoreStep({
            state,
            categoryId: action.categoryId,
            token,
            getState,
            setState,
          })
        : await executeBotRollStep({
            state,
            action,
            profileName,
            playerName: active.name,
            token,
            getState,
            setState,
          });
    if (!ok) break;
  }
}

async function performHumanRoll(getState: StoreGet, setState: StoreSet): Promise<void> {
  const { gameState, isRollingVisual } = getState();
  if (!gameState || isRollingVisual || gameState.phase.kind === "GameOver") return;
  const active = gameState.players[gameState.phase.activePlayerIndex];
  if (active?.controller.kind !== "human") return;
  if (gameState.phase.kind === "ChoosingKeep" && gameState.phase.keepMask.every((kept) => kept)) {
    setState({ errorMessage: "모든 주사위가 Keep 상태입니다. 해제하거나 점수를 기입하세요." });
    return;
  }

  const rolled = rollDice(gameState, rngRef);
  if (rolled.isErr()) {
    setState({ errorMessage: "더 이상 굴릴 수 없습니다." });
    return;
  }

  const token = matchToken;
  setState({ isRollingVisual: true, errorMessage: null, statusMessage: "주사위가 구르는 중..." });
  await performVisualRoll(rolled.value.rolledOutcomes, false);
  if (token !== matchToken) return;

  rngRef = rolled.value.nextRng;
  const nextMsg =
    rolled.value.state.phase.kind === "ReadyToScore"
      ? "마지막 굴림 완료! 점수판에서 족보를 선택하세요."
      : "Keep 할 주사위를 클릭하거나 다시 굴리세요.";
  setState({ gameState: rolled.value.state, isRollingVisual: false, statusMessage: nextMsg });
}

function performHumanToggleKeep(dieIndex: number, getState: StoreGet, setState: StoreSet): void {
  const { gameState, isRollingVisual } = getState();
  if (!gameState || isRollingVisual || gameState.phase.kind !== "ChoosingKeep") return;
  const active = gameState.players[gameState.phase.activePlayerIndex];
  if (active?.controller.kind !== "human") return;

  const toggled = toggleKeep(gameState, dieIndex);
  if (toggled.isErr()) return;
  if (toggled.value.phase.kind === "ChoosingKeep") {
    sound.playKeepToggle(Boolean(toggled.value.phase.keepMask[dieIndex]));
  }
  setState({ gameState: toggled.value, errorMessage: null });
}

async function performHumanScoreCategory(
  categoryId: string,
  getState: StoreGet,
  setState: StoreSet,
): Promise<void> {
  const { gameState, isRollingVisual } = getState();
  if (!gameState || isRollingVisual || gameState.phase.kind === "GameOver") return;
  const active = gameState.players[gameState.phase.activePlayerIndex];
  if (active?.controller.kind !== "human") return;

  const scored = scoreCategory(gameState, categoryId);
  if (scored.isErr()) {
    setState({ errorMessage: "선택한 족보에 기입할 수 없습니다." });
    return;
  }

  const flash = formatScoreFlash({
    stateBefore: gameState,
    categoryId,
    points: scored.value.points,
    awardsYachtBonus: scored.value.awardsYachtBonus,
  });
  if (flash?.isYacht) sound.playYachtCelebration();
  else sound.playScoreEntry(scored.value.points);

  diceVisual.clear();
  const token = matchToken;
  setState({
    gameState: scored.value.state,
    lastScoreFlash: flash,
    errorMessage: null,
    statusMessage: flash ? `${flash.categoryLabel}에 ${flash.points}점 기입!` : null,
  });
  await sleep(200);
  await runBotLoop(token, getState, setState);
}

export const DEFAULT_SETUP: MatchSetupConfig = {
  humanName: "나 (Player)",
  rule: YACHT_51_PRESET,
  bots: [
    { id: "bot-1", name: "안정 봇", personalityId: "conservative" },
    { id: "bot-2", name: "낭만 봇", personalityId: "gambler" },
  ],
};

function performStartMatch(config: MatchSetupConfig, getState: StoreGet, setState: StoreSet): void {
  matchToken += 1;
  const token = matchToken;
  rngRef = xoroshiro128plus(config.seed ?? Date.now());
  const created = createGame({ rule: config.rule, players: buildPlayers(config) });
  if (created.isErr()) {
    setState({ errorMessage: `매치 시작 오류: ${created.error.type}` });
    return;
  }
  diceVisual.clear();
  setState({
    gameState: created.value,
    lastSetup: config,
    isRollingVisual: false,
    statusMessage: "첫 번째 주사위를 굴려주세요!",
    lastScoreFlash: null,
    errorMessage: null,
  });
  void runBotLoop(token, getState, setState);
}

export const useGameStore = create<YachtGameStore>((set, get) => ({
  gameState: null,
  lastSetup: DEFAULT_SETUP,
  botTempo: 1,
  skipBot3D: false,
  muted: false,
  isRollingVisual: false,
  statusMessage: null,
  lastScoreFlash: null,
  errorMessage: null,
  mountTray: async (selector) => diceVisual.mount(selector),
  unmountTray: () => diceVisual.dispose(),
  startMatch: (config) => performStartMatch(config, get, set),
  rematch: () => {
    const setup = get().lastSetup;
    if (setup) performStartMatch({ ...setup, seed: Date.now() }, get, set);
  },
  resetToSetup: () => {
    matchToken += 1;
    diceVisual.clear();
    set({
      gameState: null,
      isRollingVisual: false,
      statusMessage: null,
      lastScoreFlash: null,
      errorMessage: null,
    });
  },
  setBotTempo: (botTempo) => set({ botTempo }),
  setSkipBot3D: (skipBot3D) => set({ skipBot3D }),
  toggleMute: () => {
    const muted = !get().muted;
    sound.setMuted(muted);
    set({ muted });
  },
  humanRoll: () => performHumanRoll(get, set),
  humanToggleKeep: (dieIndex) => performHumanToggleKeep(dieIndex, get, set),
  humanScoreCategory: (categoryId) => performHumanScoreCategory(categoryId, get, set),
}));
