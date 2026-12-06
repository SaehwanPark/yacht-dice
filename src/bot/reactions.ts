import type { PersonalityId } from "./personalities.ts";

interface ReactionContext {
  readonly personalityId: string;
  readonly points: number;
  readonly isYacht: boolean;
  readonly isUpperBonusUnlocked: boolean;
}

const YACHT_REACTIONS: Readonly<Record<PersonalityId, string>> = {
  conservative: "😮 이런 완벽한 확률이… 요트 달성!",
  gambler: "🔥 역시 인생은 한 방! 요트 대성공!",
  bonusHunter: "✨ 상단도 좋지만 요트도 달콤하네요!",
  optimizer: "📊 0.08% 기댓값 돌파. 최적 결과입니다.",
};

const ZERO_REACTIONS: Readonly<Record<PersonalityId, string>> = {
  conservative: "💧 아쉽지만 리스크 관리를 위해 비웁니다.",
  gambler: "🎲 다음 판 대박을 위한 추진력일 뿐!",
  bonusHunter: "📝 상단 보너스를 지키기 위한 전략적 0점입니다.",
  optimizer: "📉 기회비용이 가장 낮은 족보를 희생합니다.",
};

const HIGH_SCORE_REACTIONS: Readonly<Record<PersonalityId, string>> = {
  conservative: "🛡️ 안정적으로 고득점을 확보했습니다.",
  gambler: "⚡ 시원하게 점수 챙겨갑니다!",
  bonusHunter: "💪 보너스 페이스에 완벽히 맞춰가고 있어요.",
  optimizer: "✅ 기대 가치 대비 훌륭한 수익입니다.",
};

const BONUS_UNLOCKED_REACTIONS: Readonly<Record<PersonalityId, string>> = {
  conservative: "🏆 상단 보너스 확보로 굳히기에 들어갑니다.",
  gambler: "🎉 보너스 +35점까지 덤으로 챙겼네요!",
  bonusHunter: "🎯 목표 달성! 상단 보너스 +35점 확보!",
  optimizer: "📈 상단 보너스 조건 충족(+35점).",
};

function toPersonalityKey(id: string): PersonalityId {
  if (id === "conservative" || id === "gambler" || id === "bonusHunter" || id === "optimizer") {
    return id;
  }
  return "optimizer";
}

/** Returns a concise personality-flavored reaction line after a bot scores. */
export function getBotReaction(ctx: ReactionContext): string | null {
  const key = toPersonalityKey(ctx.personalityId);
  if (ctx.isYacht) return YACHT_REACTIONS[key];
  if (ctx.isUpperBonusUnlocked) return BONUS_UNLOCKED_REACTIONS[key];
  if (ctx.points === 0) return ZERO_REACTIONS[key];
  if (ctx.points >= 25) return HIGH_SCORE_REACTIONS[key];
  return null;
}
