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
import {
  detectInitialLocale,
  detectInitialManualOpen,
  type Locale,
  type LocalizedText,
  syncDocumentLocale,
} from "./locale.ts";

export type { Locale, LocalizedText } from "./locale.ts";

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
  readonly categoryLabel: LocalizedText;
  readonly points: number;
  readonly isYacht: boolean;
  readonly reaction: LocalizedText | null;
}

export interface YachtGameStore {
  readonly locale: Locale;
  readonly isManualOpen: boolean;
  readonly gameState: GameState | null;
  readonly availablePresets: readonly RulePreset[];
  readonly lastSetup: MatchSetupConfig | null;
  readonly botTempo: BotTempo;
  readonly skipBot3D: boolean;
  readonly muted: boolean;
  readonly isRollingVisual: boolean;
  readonly statusMessage: LocalizedText | null;
  readonly lastScoreFlash: ScoreFlash | null;
  readonly errorMessage: LocalizedText | null;
  setLocale: (locale: Locale) => void;
  openManual: () => void;
  closeManual: () => void;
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

function buildPlayers(config: MatchSetupConfig, locale: Locale): PlayerConfig[] {
  const humanFallback = locale === "en" ? "Player" : "플레이어";
  const human: PlayerConfig = {
    id: "human",
    name: config.humanName.trim() || humanFallback,
    controller: { kind: "human" },
  };
  const bots: PlayerConfig[] = config.bots.map((bot, idx) => ({
    id: bot.id || `bot-${idx + 1}`,
    name: bot.name.trim() || (locale === "en" ? `Bot ${idx + 1}` : `봇 ${idx + 1}`),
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
    setState({
      errorMessage: {
        ko: "모든 주사위가 Keep 상태입니다. 해제하거나 점수를 기입하세요.",
        en: "All dice are kept. Release at least one die or score a category.",
      },
    });
    return;
  }

  const rolled = rollDice(gameState, rngRef);
  if (rolled.isErr()) {
    setState({
      errorMessage: { ko: "더 이상 굴릴 수 없습니다.", en: "No rolls remaining this turn." },
    });
    return;
  }

  const token = matchToken;
  setState({
    isRollingVisual: true,
    errorMessage: null,
    statusMessage: { ko: "주사위가 구르는 중...", en: "Rolling dice..." },
  });
  try {
    await performVisualRoll({ outcomes: rolled.value.rolledOutcomes, skip3D: false, ports });
  } catch {
    // Visual/audio errors must not wedge the UI in isRollingVisual=true.
  }
  if (token !== matchToken) return;

  rngRef = rolled.value.nextRng;
  const nextMsg: LocalizedText =
    rolled.value.state.phase.kind === "ReadyToScore"
      ? {
          ko: "마지막 굴림 완료! 점수판에서 족보를 선택하세요.",
          en: "Final roll complete! Pick a category on the scoreboard.",
        }
      : {
          ko: "Keep 할 주사위를 클릭하거나 다시 굴리세요.",
          en: "Click dice in Keep Dock to lock, or roll again.",
        };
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
    setState({
      errorMessage: {
        ko: "선택한 족보에 기입할 수 없습니다.",
        en: "Cannot score in the selected category.",
      },
    });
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
    statusMessage: flash
      ? {
          ko: `${flash.categoryLabel.ko}에 ${flash.points}점 기입!`,
          en: `Scored ${flash.points} pts in ${flash.categoryLabel.en}!`,
        }
      : null,
  });
  await sleep(200);
  await runBotLoop({ token, ports, getState, setState });
}

function performStartMatch(config: MatchSetupConfig, getState: StoreGet, setState: StoreSet): void {
  matchToken += 1;
  const token = matchToken;
  rngRef = xoroshiro128plus(config.seed ?? Date.now());
  const created = createGame({
    rule: config.rule,
    players: buildPlayers(config, getState().locale),
  });
  if (created.isErr()) {
    setState({
      errorMessage: {
        ko: `매치 시작 오류: ${created.error.type}`,
        en: `Match start error: ${created.error.type}`,
      },
    });
    return;
  }
  diceVisual.clear();
  setState({
    gameState: created.value,
    lastSetup: config,
    isRollingVisual: false,
    statusMessage: { ko: "첫 번째 주사위를 굴려주세요!", en: "Roll the dice to start your turn!" },
    lastScoreFlash: null,
    errorMessage: null,
  });
  void runBotLoop({ token, ports, getState, setState });
}

export function getDefaultSetup(locale: Locale): MatchSetupConfig {
  return locale === "en"
    ? {
        humanName: "Player",
        rule: YACHT_51_PRESET,
        bots: [
          { id: "bot-1", name: "Steady Bot", personalityId: "conservative" },
          { id: "bot-2", name: "Gambler Bot", personalityId: "gambler" },
        ],
      }
    : {
        humanName: "나 (Player)",
        rule: YACHT_51_PRESET,
        bots: [
          { id: "bot-1", name: "안정 봇", personalityId: "conservative" },
          { id: "bot-2", name: "낭만 봇", personalityId: "gambler" },
        ],
      };
}

export const DEFAULT_SETUP: MatchSetupConfig = getDefaultSetup("ko");

const INITIAL_LOCALE = detectInitialLocale();
syncDocumentLocale(INITIAL_LOCALE);

function buildMatchActions(
  set: StoreSet,
  get: StoreGet,
): Pick<
  YachtGameStore,
  | "setLocale"
  | "openManual"
  | "closeManual"
  | "mountTray"
  | "unmountTray"
  | "startMatch"
  | "rematch"
  | "resetToSetup"
> {
  return {
    setLocale: (locale) => {
      syncDocumentLocale(locale);
      set({ locale });
    },
    openManual: () => set({ isManualOpen: true }),
    closeManual: () => set({ isManualOpen: false }),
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
  };
}

export const useGameStore = create<YachtGameStore>((set, get) => ({
  locale: INITIAL_LOCALE,
  isManualOpen: detectInitialManualOpen(),
  gameState: null,
  availablePresets: BUILT_IN_RULE_PRESETS,
  lastSetup: getDefaultSetup(INITIAL_LOCALE),
  botTempo: 1,
  skipBot3D: false,
  muted: false,
  isRollingVisual: false,
  statusMessage: null,
  lastScoreFlash: null,
  errorMessage: null,
  ...buildMatchActions(set, get),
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
