import type { PersonalityId } from "./personalities.ts";

export interface LocalizedReaction {
  readonly ko: string;
  readonly en: string;
}

interface ReactionContext {
  readonly personalityId: string;
  readonly points: number;
  readonly isYacht: boolean;
  readonly isUpperBonusUnlocked: boolean;
}

const YACHT_REACTIONS: Readonly<Record<PersonalityId, LocalizedReaction>> = {
  conservative: {
    ko: "😮 이런 완벽한 확률이… 요트 달성!",
    en: "😮 What odds… a clean Yacht!",
  },
  gambler: {
    ko: "🔥 역시 인생은 한 방! 요트 대성공!",
    en: "🔥 Go big or go home! Yacht landed!",
  },
  bonusHunter: {
    ko: "✨ 상단도 좋지만 요트도 달콤하네요!",
    en: "✨ Love the upper bonus, but a Yacht hits sweet!",
  },
  optimizer: {
    ko: "📊 0.08% 기댓값 돌파. 최적 결과입니다.",
    en: "📊 0.08% tail event realized. Optimal outcome.",
  },
};

const ZERO_REACTIONS: Readonly<Record<PersonalityId, LocalizedReaction>> = {
  conservative: {
    ko: "💧 아쉽지만 리스크 관리를 위해 비웁니다.",
    en: "💧 Unfortunate, taking a safe zero for risk control.",
  },
  gambler: {
    ko: "🎲 다음 판 대박을 위한 추진력일 뿐!",
    en: "🎲 Just building momentum for the next big roll!",
  },
  bonusHunter: {
    ko: "📝 상단 보너스를 지키기 위한 전략적 0점입니다.",
    en: "📝 Tactical zero to protect the upper bonus pace.",
  },
  optimizer: {
    ko: "📉 기회비용이 가장 낮은 족보를 희생합니다.",
    en: "📉 Sacrificing the lowest opportunity-cost slot.",
  },
};

const HIGH_SCORE_REACTIONS: Readonly<Record<PersonalityId, LocalizedReaction>> = {
  conservative: {
    ko: "🛡️ 안정적으로 고득점을 확보했습니다.",
    en: "🛡️ Solid high score locked in safely.",
  },
  gambler: {
    ko: "⚡ 시원하게 점수 챙겨갑니다!",
    en: "⚡ Cashing in big on that roll!",
  },
  bonusHunter: {
    ko: "💪 보너스 페이스에 완벽히 맞춰가고 있어요.",
    en: "💪 Right on pace for the upper bonus.",
  },
  optimizer: {
    ko: "✅ 기대 가치 대비 훌륭한 수익입니다.",
    en: "✅ Strong return above expected value.",
  },
};

const BONUS_UNLOCKED_REACTIONS: Readonly<Record<PersonalityId, LocalizedReaction>> = {
  conservative: {
    ko: "🏆 상단 보너스 확보로 굳히기에 들어갑니다.",
    en: "🏆 Upper bonus secured—time to lock down the lead.",
  },
  gambler: {
    ko: "🎉 보너스 +35점까지 덤으로 챙겼네요!",
    en: "🎉 Picked up the +35 bonus on top!",
  },
  bonusHunter: {
    ko: "🎯 목표 달성! 상단 보너스 +35점 확보!",
    en: "🎯 Mission accomplished! +35 upper bonus secured!",
  },
  optimizer: {
    ko: "📈 상단 보너스 조건 충족(+35점).",
    en: "📈 Upper bonus threshold reached (+35 pts).",
  },
};

function toPersonalityKey(id: string): PersonalityId {
  if (id === "conservative" || id === "gambler" || id === "bonusHunter" || id === "optimizer") {
    return id;
  }
  return "optimizer";
}

/** Returns a bilingual personality-flavored reaction pair after a bot scores. */
export function getBotReactionBilingual(ctx: ReactionContext): LocalizedReaction | null {
  const key = toPersonalityKey(ctx.personalityId);
  if (ctx.isYacht) return YACHT_REACTIONS[key];
  if (ctx.isUpperBonusUnlocked) return BONUS_UNLOCKED_REACTIONS[key];
  if (ctx.points === 0) return ZERO_REACTIONS[key];
  if (ctx.points >= 25) return HIGH_SCORE_REACTIONS[key];
  return null;
}

/** Returns a concise personality-flavored reaction line after a bot scores. */
export function getBotReaction(ctx: ReactionContext, locale: "ko" | "en" = "ko"): string | null {
  const pair = getBotReactionBilingual(ctx);
  return pair ? pair[locale] : null;
}
