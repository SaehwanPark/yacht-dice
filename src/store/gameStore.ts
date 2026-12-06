import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import { create } from "zustand";
import { DiceBoxThreeJsAdapter, HowlerSoundAdapter } from "../adapters/index.ts";
import {
  BUILT_IN_RULE_PRESETS,
  createGame,
  type GameState,
  type PlayerConfig,
  type RulePreset,
  rollDice,
  scoreCategory,
  toggleKeep,
  YACHT_51_PRESET,
} from "../domain/index.ts";
import type { DiceVisualPort, SoundPort } from "../ports/index.ts";
import {
  formatScoreFlash,
  type OrchestratorPorts,
  performVisualRoll,
  runBotLoop,
  type StoreGet,
  type StoreSet,
  sleep,
} from "./botOrchestrator.ts";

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
  readonly reaction: string | null;
}

export interface YachtGameStore {
  readonly gameState: GameState | null;
  readonly availablePresets: readonly RulePreset[];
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
  addCustomPreset: (preset: RulePreset) => void;
  humanRoll: () => Promise<void>;
  humanToggleKeep: (dieIndex: number) => void;
  humanScoreCategory: (categoryId: string) => Promise<void>;
}

const diceVisual: DiceVisualPort = new DiceBoxThreeJsAdapter();
const sound: SoundPort = new HowlerSoundAdapter();
let rngRef: RandomGenerator = xoroshiro128plus(Date.now());
let matchToken = 0;

const ports: OrchestratorPorts = {
  diceVisual,
  sound,
  getRng: () => rngRef,
  setRng: (next) => {
    rngRef = next;
  },
  getToken: () => matchToken,
};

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
  try {
    await performVisualRoll({ outcomes: rolled.value.rolledOutcomes, skip3D: false, ports });
  } catch {
    // Visual/audio errors must not wedge the UI in isRollingVisual=true.
  }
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
  setState({ gameState: toggled.value, errorMessage: null });
  if (toggled.value.phase.kind === "ChoosingKeep") {
    try {
      sound.playKeepToggle(Boolean(toggled.value.phase.keepMask[dieIndex]));
    } catch {
      // Ignore audio errors after state is updated.
    }
  }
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
    stateAfter: scored.value.state,
    categoryId,
    points: scored.value.points,
    awardsYachtBonus: scored.value.awardsYachtBonus,
  });
  try {
    if (flash?.isYacht) sound.playYachtCelebration();
    else sound.playScoreEntry(scored.value.points);
  } catch {
    // Ignore audio errors during score entry.
  }

  diceVisual.clear();
  const token = matchToken;
  setState({
    gameState: scored.value.state,
    lastScoreFlash: flash,
    errorMessage: null,
    statusMessage: flash ? `${flash.categoryLabel}에 ${flash.points}점 기입!` : null,
  });
  await sleep(200);
  await runBotLoop({ token, ports, getState, setState });
}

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
  void runBotLoop({ token, ports, getState, setState });
}

export const DEFAULT_SETUP: MatchSetupConfig = {
  humanName: "나 (Player)",
  rule: YACHT_51_PRESET,
  bots: [
    { id: "bot-1", name: "안정 봇", personalityId: "conservative" },
    { id: "bot-2", name: "낭만 봇", personalityId: "gambler" },
  ],
};

export const useGameStore = create<YachtGameStore>((set, get) => ({
  gameState: null,
  availablePresets: BUILT_IN_RULE_PRESETS,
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
  addCustomPreset: (preset) => {
    const existing = get().availablePresets.filter((p) => p.id !== preset.id);
    set({ availablePresets: [...existing, preset] });
  },
  humanRoll: () => performHumanRoll(get, set),
  humanToggleKeep: (dieIndex) => performHumanToggleKeep(dieIndex, get, set),
  humanScoreCategory: (categoryId) => performHumanScoreCategory(categoryId, get, set),
}));
