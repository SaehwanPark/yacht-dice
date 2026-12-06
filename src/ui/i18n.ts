import type { Locale, LocalizedText } from "../store/gameStore.ts";

export interface UiCopy {
  readonly common: {
    readonly manualButton: string;
    readonly appTitle: string;
    readonly dieAriaLabel: (face: number) => string;
  };
  readonly setup: {
    readonly badge: string;
    readonly title: string;
    readonly subtitle: string;
    readonly humanNameLabel: string;
    readonly rulePresetLabel: string;
    readonly roundsUnit: (rounds: number) => string;
    readonly botCountLabel: string;
    readonly botCountOption: (bots: number) => string;
    readonly botNameLabel: (index: number) => string;
    readonly botStyleLabel: string;
    readonly startMatch: string;
    readonly customOpenButton: string;
    readonly customTitle: string;
    readonly close: string;
    readonly customApply: string;
    readonly customInvalidJson: string;
    readonly customSchemaError: (msg: string) => string;
  };
  readonly tray: {
    readonly gameOver: string;
    readonly roundProgress: (round: number, total: number) => string;
    readonly activeTurn: (name: string) => string;
    readonly skipBot3D: (on: boolean) => string;
    readonly soundToggle: (muted: boolean) => string;
    readonly newMatch: string;
    readonly rollsRemaining: (left: number, max: number) => string;
    readonly defaultStatus: string;
    readonly rolling: string;
    readonly rollDice: string;
    readonly reroll: (left: number) => string;
  };
  readonly keep: {
    readonly title: string;
    readonly botSync: string;
    readonly rolling: string;
    readonly clickToToggle: string;
    readonly readyToScore: string;
    readonly waitRoll: string;
    readonly rollingSlot: string;
    readonly waitingSlot: string;
  };
  readonly score: {
    readonly titlePrefix: string;
    readonly categoryHeader: string;
    readonly youTag: string;
    readonly upperBonusLabel: (threshold: number, bonus: number) => string;
    readonly yachtBonusLabel: (bonus: number) => string;
    readonly totalLabel: string;
    readonly flashScore: (player: string, category: string, points: number) => string;
  };
  readonly gameOver: {
    readonly badge: string;
    readonly title: string;
    readonly rankLabel: (rank: number) => string;
    readonly summaryLine: (params: {
      readonly upper: number;
      readonly upperBonus: number;
      readonly lower: number;
      readonly yachtBonus: number;
    }) => string;
    readonly rematch: string;
    readonly newSetup: string;
  };
}

const KO_COPY: UiCopy = {
  common: {
    manualButton: "매뉴얼 · 룰",
    appTitle: "Yacht Dice",
    dieAriaLabel: (face) => `주사위 ${face}`,
  },
  setup: {
    badge: "3D Tabletop Yacht Dice",
    title: "요트 다이스 (Yacht Dice)",
    subtitle: "성향별 AI 봇 1~3명과 함께 즐기는 메타데이터 룰 기반 3D 요트 게임",
    humanNameLabel: "플레이어 이름",
    rulePresetLabel: "게임 룰 프리셋",
    roundsUnit: (rounds) => `${rounds}라운드`,
    botCountLabel: "상대 AI 봇 인원",
    botCountOption: (bots) => `${bots}명 (${bots + 1}인전)`,
    botNameLabel: (index) => `봇 ${index + 1} 이름`,
    botStyleLabel: "성향 프로필",
    startMatch: "매치 시작하기",
    customOpenButton: "+ 커스텀 룰 JSON 불러오기",
    customTitle: "커스텀 룰 JSON 불러오기",
    close: "닫기",
    customApply: "검증 및 적용",
    customInvalidJson: "올바른 JSON 형식이 아닙니다.",
    customSchemaError: (msg) => `스키마 검증 실패: ${msg}`,
  },
  tray: {
    gameOver: "게임 종료",
    roundProgress: (round, total) => `라운드 ${round} / ${total}`,
    activeTurn: (name) => `차례: ${name}`,
    skipBot3D: (on) => `봇 3D 생략 ${on ? "ON" : "OFF"}`,
    soundToggle: (muted) => (muted ? "음소거" : "사운드 ON"),
    newMatch: "새 매치",
    rollsRemaining: (left, max) => `남은 굴림: ${left} / ${max}`,
    defaultStatus: "주사위를 굴려 턴을 시작하세요.",
    rolling: "굴리는 중...",
    rollDice: "주사위 굴리기",
    reroll: (left) => `재굴림 (${left}회 남음)`,
  },
  keep: {
    title: "Keep Dock (보관 슬롯)",
    botSync: "봇 차례 동기화 영역",
    rolling: "주사위 굴리는 중...",
    clickToToggle: "클릭하여 주사위 유지/해제",
    readyToScore: "최종 굴림 완료 · 점수판에서 족보 선택",
    waitRoll: "주사위를 굴려 턴을 시작하세요",
    rollingSlot: "굴림 중",
    waitingSlot: "대기",
  },
  score: {
    titlePrefix: "점수판",
    categoryHeader: "족보",
    youTag: "나",
    upperBonusLabel: (threshold, bonus) => `상단 보너스 (${threshold}점 이상 +${bonus})`,
    yachtBonusLabel: (bonus) => `보너스 야추 (+${bonus})`,
    totalLabel: "총점",
    flashScore: (player, category, points) => `${player}: ${category} +${points}점`,
  },
  gameOver: {
    badge: "Match Complete",
    title: "최종 순위",
    rankLabel: (rank) => `${rank}위`,
    summaryLine: ({ upper, upperBonus, lower, yachtBonus }) =>
      `상단 ${upper}${upperBonus > 0 ? ` (+${upperBonus})` : ""} · 하단 ${lower}${
        yachtBonus > 0 ? ` · 보너스 야찌 +${yachtBonus}` : ""
      }`,
    rematch: "같은 설정으로 다시하기",
    newSetup: "새 설정",
  },
};

const EN_COPY: UiCopy = {
  common: {
    manualButton: "Manual & Rules",
    appTitle: "Yacht Dice",
    dieAriaLabel: (face) => `Die ${face}`,
  },
  setup: {
    badge: "3D Tabletop Yacht Dice",
    title: "Yacht Dice",
    subtitle: "Metadata-driven 3D Yacht & Yahtzee against 1–3 personality-driven AI bots",
    humanNameLabel: "Player Name",
    rulePresetLabel: "Rule Preset",
    roundsUnit: (rounds) => `${rounds} rounds`,
    botCountLabel: "AI Opponents",
    botCountOption: (bots) => `${bots} Bot${bots > 1 ? "s" : ""} (${bots + 1}P)`,
    botNameLabel: (index) => `Bot ${index + 1} Name`,
    botStyleLabel: "Personality",
    startMatch: "Start Match",
    customOpenButton: "+ Import Custom Rule JSON",
    customTitle: "Import Custom Rule JSON",
    close: "Close",
    customApply: "Validate & Apply",
    customInvalidJson: "Invalid JSON syntax.",
    customSchemaError: (msg) => `Schema validation failed: ${msg}`,
  },
  tray: {
    gameOver: "Match Over",
    roundProgress: (round, total) => `Round ${round} / ${total}`,
    activeTurn: (name) => `Turn: ${name}`,
    skipBot3D: (on) => `Skip Bot 3D: ${on ? "ON" : "OFF"}`,
    soundToggle: (muted) => (muted ? "Muted" : "Sound ON"),
    newMatch: "New Match",
    rollsRemaining: (left, max) => `Rolls left: ${left} / ${max}`,
    defaultStatus: "Roll the dice to begin your turn.",
    rolling: "Rolling...",
    rollDice: "Roll Dice",
    reroll: (left) => `Reroll (${left} left)`,
  },
  keep: {
    title: "Keep Dock",
    botSync: "Bot Turn Sync",
    rolling: "Rolling dice...",
    clickToToggle: "Click dice to keep or release",
    readyToScore: "Final roll done · Choose a category to score",
    waitRoll: "Roll the dice to begin",
    rollingSlot: "Rolling",
    waitingSlot: "Empty",
  },
  score: {
    titlePrefix: "Scoreboard",
    categoryHeader: "Category",
    youTag: "You",
    upperBonusLabel: (threshold, bonus) => `Upper Bonus (${threshold}+ pts → +${bonus})`,
    yachtBonusLabel: (bonus) => `Yahtzee Bonus (+${bonus})`,
    totalLabel: "Total",
    flashScore: (player, category, points) => `${player}: ${category} +${points} pts`,
  },
  gameOver: {
    badge: "Match Complete",
    title: "Final Standings",
    rankLabel: (rank) => `#${rank}`,
    summaryLine: ({ upper, upperBonus, lower, yachtBonus }) =>
      `Upper ${upper}${upperBonus > 0 ? ` (+${upperBonus})` : ""} · Lower ${lower}${
        yachtBonus > 0 ? ` · Bonus +${yachtBonus}` : ""
      }`,
    rematch: "Rematch Same Setup",
    newSetup: "New Setup",
  },
};

export function getUiCopy(locale: Locale): UiCopy {
  return locale === "en" ? EN_COPY : KO_COPY;
}

export function pickText(text: LocalizedText, locale: Locale): string {
  return locale === "en" ? text.en : text.ko;
}
