import type { Locale } from "../store/gameStore.ts";

export interface RuleTableRow {
  readonly category: string;
  readonly condition: string;
  readonly yacht51: string;
  readonly classicYahtzee: string;
}

export interface ManualCopy {
  readonly badge: string;
  readonly title: string;
  readonly subtitle: string;
  readonly playNowButton: string;
  readonly howToPlayHeading: string;
  readonly howToPlaySteps: readonly string[];
  readonly controlsHeading: string;
  readonly controlsItems: readonly { readonly label: string; readonly desc: string }[];
  readonly rulesHeading: string;
  readonly rulesIntro: string;
  readonly ruleTableHeaders: readonly [string, string, string, string];
  readonly ruleRows: readonly RuleTableRow[];
  readonly specialRulesHeading: string;
  readonly specialRules: readonly string[];
  readonly botsHeading: string;
  readonly botsIntro: string;
  readonly customRulesHeading: string;
  readonly customRulesDesc: string;
}

const KO_MANUAL: ManualCopy = {
  badge: "Player Guide & Rulebook",
  title: "요트 다이스 매뉴얼 · 게임 룰",
  subtitle:
    "『세계 게임전집 51』 요트 룰과 클래식 야찌 룰, 조작법 및 AI 성향 가이드를 한눈에 확인하세요.",
  playNowButton: "게임으로 돌아가기",
  howToPlayHeading: "1. 플레이 방법",
  howToPlaySteps: [
    "매치 설정 화면에서 플레이어 이름, 게임 룰 프리셋(요트 51 / 클래식 야찌 / 커스텀 JSON), AI 봇 인원(1~3명) 및 성향을 선택한 뒤 '매치 시작하기'를 누릅니다.",
    "내 차례가 되면 한 턴에 최대 3번 주사위를 굴릴 수 있습니다. 첫 굴림 후 3D 트레이의 주사위 눈금이 아래 Keep Dock(보관 슬롯)에 즉시 동기화됩니다.",
    "원하는 주사위를 Keep Dock에서 클릭해 'KEEP' 상태로 고정하고, 남은 주사위만 재굴림하세요. Keep 상태의 주사위를 다시 클릭하면 해제됩니다.",
    "만족스러운 조합이 나오거나 3번의 굴림을 모두 마치면, 오른쪽 점수판의 노란색 미리보기(+점수) 칸 중 비어 있는 족보를 클릭해 점수를 기입합니다. 조건에 맞지 않아도 0점으로 기입할 수 있습니다.",
    "모든 참가자가 점수판의 모든 족보(12라운드 또는 13라운드)를 채우면 최종 합산 점수가 가장 높은 플레이어가 승리합니다.",
  ],
  controlsHeading: "2. 조작 및 편의 기능",
  controlsItems: [
    {
      label: "Keep Dock 분리 조작",
      desc: "3D 주사위를 직접 클릭하는 오작동 없이, Keep Dock 슬롯으로 정확하게 주사위를 고정/해제할 수 있습니다.",
    },
    {
      label: "봇 배속 (1x / 2x / 3x)",
      desc: "다인 AI 대전 시 봇 턴 템포를 빠르게 조절할 수 있습니다.",
    },
    {
      label: "봇 3D 생략 (ON / OFF)",
      desc: "봇 차례의 3D 굴림 연출을 건너뛰고 AI 계산 결과를 즉시 반영해 빠르게 진행합니다.",
    },
    {
      label: "사운드 & 언어 (KO / EN)",
      desc: "주사위·컵·점수 기입 효과음을 음소거하거나 한국어/영어를 실시간으로 전환할 수 있습니다.",
    },
  ],
  rulesHeading: "3. 족보 및 점수 규칙 비교",
  rulesIntro:
    "기본 프리셋인 『세계 게임전집 51』 요트(12라운드)와 전통 클래식 야찌(13라운드)의 차이를 정리했습니다.",
  ruleTableHeaders: ["족보", "성립 조건", "요트 51 (12R)", "클래식 야찌 (13R)"],
  ruleRows: [
    {
      category: "에이스 ~ 식스 (1~6)",
      condition: "해당 눈금의 주사위",
      yacht51: "해당 눈금 합계",
      classicYahtzee: "해당 눈금 합계",
    },
    {
      category: "상단 보너스",
      condition: "상단 6개 항목 합계 63점 이상",
      yacht51: "+35점",
      classicYahtzee: "+35점",
    },
    {
      category: "초이스 / 찬스",
      condition: "조건 없음 (아무 조합)",
      yacht51: "주사위 5개 총합",
      classicYahtzee: "주사위 5개 총합",
    },
    {
      category: "쓰리 오브 어 카인드",
      condition: "같은 눈 3개 이상",
      yacht51: "없음",
      classicYahtzee: "주사위 5개 총합",
    },
    {
      category: "포 오브 어 카인드",
      condition: "같은 눈 4개 이상",
      yacht51: "주사위 5개 총합 (5동일 인정)",
      classicYahtzee: "주사위 5개 총합 (5동일 인정)",
    },
    {
      category: "풀 하우스",
      condition: "같은 눈 3개 + 다른 눈 2개",
      yacht51: "주사위 5개 총합 (5동일 인정)",
      classicYahtzee: "고정 25점 (5동일은 조커만)",
    },
    {
      category: "스몰 스트레이트",
      condition: "연속된 눈 4개 (예: 1-2-3-4)",
      yacht51: "고정 15점",
      classicYahtzee: "고정 30점",
    },
    {
      category: "라지 스트레이트",
      condition: "연속된 눈 5개 (1-2-3-4-5 / 2-3-4-5-6)",
      yacht51: "고정 30점",
      classicYahtzee: "고정 40점",
    },
    {
      category: "요트 / 야찌",
      condition: "주사위 5개 모두 같은 눈",
      yacht51: "고정 50점",
      classicYahtzee: "고정 50점 (+보너스 야찌 100점)",
    },
  ],
  specialRulesHeading: "세부 차이 & 특수 규칙",
  specialRules: [
    "요트 51 풀하우스: 고정 25점이 아니라 나온 주사위 5개의 총합(최대 30점, 1-1-1-2-2는 7점)을 얻으며, 요트(5동일) 눈도 풀하우스·포카드에 넣을 수 있습니다.",
    "클래식 야찌 보너스 & 조커 룰: 이미 야찌 칸에 50점을 채운 상태에서 다시 5동일이 나오면 보너스 +100점을 얻고, 해당 상단 숫자 칸이 비어 있으면 우선 기입하며 차있으면 하단 족보(고정 점수 포함)를 조커로 채울 수 있습니다.",
  ],
  botsHeading: "4. AI 봇 성향 4종",
  botsIntro:
    "모든 봇은 현재 선택된 룰 메타데이터를 직접 읽어 기댓값(EV)과 분산을 계산하므로 커스텀 룰에서도 동일하게 전략을 구사합니다.",
  customRulesHeading: "5. 커스텀 룰 JSON 불러오기",
  customRulesDesc:
    "매치 설정 화면의 '+ 커스텀 룰 JSON 불러오기'에서 JSON 파일을 업로드하거나 붙여넣어 주사위 개수, 턴당 굴림 횟수, 상단 보너스 기준, 족보 구성을 자유롭게 바꿔 플레이할 수 있습니다.",
};

const EN_MANUAL: ManualCopy = {
  badge: "Player Guide & Rulebook",
  title: "Yacht Dice Manual & Rules",
  subtitle:
    "Learn how to play, compare Clubhouse 51 Yacht vs. Classic Yahtzee scoring rules, and explore the 4 AI bot personalities.",
  playNowButton: "Back to Game",
  howToPlayHeading: "1. How to Play",
  howToPlaySteps: [
    "On the Setup screen, enter your name, pick a Rule Preset (Yacht 51, Classic Yahtzee, or import a Custom Rule JSON), choose 1–3 AI opponents and their personalities, then click 'Start Match'.",
    "On your turn you get up to 3 rolls. After each roll, the 3D dice in the Roll Tray sync straight to the Keep Dock below.",
    "Click any die in the Keep Dock to toggle 'KEEP' before rerolling. Only unkept dice are thrown on your next roll.",
    "Whenever you are happy with your dice—or after your 3rd roll—click any open category with a highlighted preview (+pts) in the Scoreboard to lock in your score (including 0 pts as a tactical sacrifice).",
    "Once every player completes all categories (12 or 13 rounds), the highest total score wins.",
  ],
  controlsHeading: "2. Controls & Convenience",
  controlsItems: [
    {
      label: "Dedicated Keep Dock",
      desc: "Locking dice lives in the Keep Dock rather than 3D raycasting, eliminating misclicks.",
    },
    {
      label: "Bot Tempo (1x / 2x / 3x)",
      desc: "Speed up AI turns for brisk multi-bot matches.",
    },
    {
      label: "Skip Bot 3D (ON / OFF)",
      desc: "Skip 3D animations on AI turns and apply bot decisions instantly.",
    },
    {
      label: "Sound & Language (KO / EN)",
      desc: "Mute/unmute pitch-varied dice audio or switch between Korean and English anytime.",
    },
  ],
  rulesHeading: "3. Scoring Rules Comparison",
  rulesIntro:
    "Compare the default Clubhouse Games 51 Yacht (12 rounds) and Traditional Classic Yahtzee (13 rounds).",
  ruleTableHeaders: ["Category", "Requirement", "Yacht 51 (12R)", "Classic Yahtzee (13R)"],
  ruleRows: [
    {
      category: "Aces – Sixes (1–6)",
      condition: "Dice showing that face",
      yacht51: "Sum of matching dice",
      classicYahtzee: "Sum of matching dice",
    },
    {
      category: "Upper Bonus",
      condition: "Upper section sum ≥ 63",
      yacht51: "+35 pts",
      classicYahtzee: "+35 pts",
    },
    {
      category: "Choice / Chance",
      condition: "Any combination",
      yacht51: "Sum of all 5 dice",
      classicYahtzee: "Sum of all 5 dice",
    },
    {
      category: "3 of a Kind",
      condition: "3+ matching dice",
      yacht51: "Not included",
      classicYahtzee: "Sum of all 5 dice",
    },
    {
      category: "4 of a Kind",
      condition: "4+ matching dice",
      yacht51: "Sum of all 5 (5-of-a-kind valid)",
      classicYahtzee: "Sum of all 5 (5-of-a-kind valid)",
    },
    {
      category: "Full House",
      condition: "3 of one face + 2 of another",
      yacht51: "Sum of all 5 (5-of-a-kind valid)",
      classicYahtzee: "Fixed 25 pts (5-of-a-kind via Joker only)",
    },
    {
      category: "Small Straight",
      condition: "4 sequential dice (e.g. 1-2-3-4)",
      yacht51: "Fixed 15 pts",
      classicYahtzee: "Fixed 30 pts",
    },
    {
      category: "Large Straight",
      condition: "5 sequential dice (1–5 or 2–6)",
      yacht51: "Fixed 30 pts",
      classicYahtzee: "Fixed 40 pts",
    },
    {
      category: "Yacht / Yahtzee",
      condition: "All 5 dice identical",
      yacht51: "Fixed 50 pts",
      classicYahtzee: "Fixed 50 pts (+100 Yahtzee Bonus)",
    },
  ],
  specialRulesHeading: "Key Rule Differences",
  specialRules: [
    "Yacht 51 Full House: Scores the sum of all five dice (e.g., 6-6-6-5-5 = 28 pts) instead of a flat 25, and 5-of-a-kind satisfies both 4 of a Kind and Full House.",
    "Classic Yahtzee Bonus & Joker Rule: Rolling another 5-of-a-kind after scoring 50 in Yahtzee awards a +100 bonus. Under the Joker rule, fill the matching Upper face if open; otherwise score any open Lower category (even fixed-point categories like Full House or Straights).",
  ],
  botsHeading: "4. AI Bot Personalities",
  botsIntro:
    "Every bot computes expected values directly from the active JSON rule metadata, adapting automatically to built-in and custom rule sets.",
  customRulesHeading: "5. Custom Rule JSON",
  customRulesDesc:
    "Use '+ Import Custom Rule JSON' on the Setup screen to upload or paste a custom rule JSON configuring dice count, rolls per turn, upper bonus threshold, and categories.",
};

export function getManualCopy(locale: Locale): ManualCopy {
  return locale === "en" ? EN_MANUAL : KO_MANUAL;
}
