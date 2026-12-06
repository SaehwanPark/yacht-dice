/** Supported AI personality identifiers. */
export type PersonalityId = "conservative" | "gambler" | "bonusHunter" | "optimizer";

/**
 * Metadata-independent weight vector controlling a bot's risk appetite,
 * upper-bonus focus, high-ceiling attraction, and sacrifice discipline.
 */
export interface PersonalityProfile {
  readonly id: PersonalityId;
  readonly name: string;
  readonly nameKo: string;
  readonly summary: string;
  readonly summaryKo: string;
  readonly evWeight: number;
  readonly varianceWeight: number;
  readonly zeroPenalty: number;
  readonly highCeilingMultiplier: number;
  readonly upperBonusWeight: number;
  readonly upperTripletBonus: number;
  readonly sacrificeWeight: number;
  readonly simulationCount: number;
}

export const BOT_PERSONALITIES: Readonly<Record<PersonalityId, PersonalityProfile>> = {
  conservative: {
    id: "conservative",
    name: "Conservative",
    nameKo: "안정 추구형",
    summary: "Avoids variance and zero-score risks to secure steady points.",
    summaryKo: "분산과 0점 리스크를 피하며 확실한 점수를 챙깁니다.",
    evWeight: 1.0,
    varianceWeight: -0.35,
    zeroPenalty: 18,
    highCeilingMultiplier: 0.9,
    upperBonusWeight: 1.0,
    upperTripletBonus: 6,
    sacrificeWeight: 1.0,
    simulationCount: 100,
  },
  gambler: {
    id: "gambler",
    name: "Gambler",
    nameKo: "야추 낭만파",
    summary: "Embraces high variance and boldly chases Yacht and Large Straight.",
    summaryKo: "높은 분산과 요트·라지 스트레이트 등 대박 족보를 과감히 노립니다.",
    evWeight: 0.85,
    varianceWeight: 0.55,
    zeroPenalty: 4,
    highCeilingMultiplier: 1.9,
    upperBonusWeight: 0.7,
    upperTripletBonus: 2,
    sacrificeWeight: 0.8,
    simulationCount: 100,
  },
  bonusHunter: {
    id: "bonusHunter",
    name: "Bonus Hunter",
    nameKo: "보너스 집착형",
    summary: "Prioritizes reaching the 63-point Upper Section bonus (+35 pts).",
    summaryKo: "상단 63점 보너스(+35점) 달성을 최우선 목표로 삼습니다.",
    evWeight: 0.95,
    varianceWeight: -0.05,
    zeroPenalty: 10,
    highCeilingMultiplier: 0.95,
    upperBonusWeight: 2.6,
    upperTripletBonus: 26,
    sacrificeWeight: 1.0,
    simulationCount: 100,
  },
  optimizer: {
    id: "optimizer",
    name: "Optimizer",
    nameKo: "기계적 최적화형",
    summary: "Maximizes pure expected value and opportunity cost across turns.",
    summaryKo: "순수 기댓값과 남은 턴의 기회비용을 냉정하게 최적화합니다.",
    evWeight: 1.15,
    varianceWeight: 0,
    zeroPenalty: 8,
    highCeilingMultiplier: 1.05,
    upperBonusWeight: 1.4,
    upperTripletBonus: 8,
    sacrificeWeight: 1.5,
    simulationCount: 120,
  },
};

export const BOT_PERSONALITY_LIST: readonly PersonalityProfile[] = [
  BOT_PERSONALITIES.conservative,
  BOT_PERSONALITIES.gambler,
  BOT_PERSONALITIES.bonusHunter,
  BOT_PERSONALITIES.optimizer,
];

/** Resolves a personality profile by id, defaulting to `optimizer` for unknown ids. */
export function getPersonalityProfile(personalityId: string): PersonalityProfile {
  if (personalityId in BOT_PERSONALITIES) {
    return BOT_PERSONALITIES[personalityId as PersonalityId];
  }
  return BOT_PERSONALITIES.optimizer;
}
