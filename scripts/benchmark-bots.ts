import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import type { RandomGenerator } from "pure-rand/types/RandomGenerator";
import {
  BOT_PERSONALITY_LIST,
  type BotAction,
  decideBotAction,
  type PersonalityProfile,
} from "../src/bot/index.ts";
import {
  createGame,
  type GameState,
  getPlayerScoreBreakdown,
  rollDice,
  scoreCategory,
  setKeepMask,
  YACHT_51_PRESET,
} from "../src/domain/index.ts";

interface PersonalityStats {
  readonly profile: PersonalityProfile;
  games: number;
  totalScore: number;
  upperBonusHits: number;
  yachtScoredHits: number;
  yachtAttempts: number;
  turnCount: number;
  turnLatenciesMs: number[];
}

const GAMES_PER_PERSONALITY = 250; // 250 x 4 personalities = 1,000 bot games total

function applyBenchmarkAction(params: {
  readonly state: GameState;
  readonly rng: RandomGenerator;
  readonly action: BotAction;
  readonly stats: PersonalityStats;
}): { readonly state: GameState; readonly rng: RandomGenerator; readonly turnScored: boolean } {
  const { state, rng, action, stats } = params;
  if (action.type === "RollDice") {
    const rolled = rollDice(state, rng);
    if (rolled.isErr()) throw new Error("RollDice failed");
    return { state: rolled.value.state, rng: rolled.value.nextRng, turnScored: false };
  }
  if (action.type === "RerollWithKeepMask") {
    if (state.phase.kind === "ChoosingKeep") {
      const keptFaces = state.phase.dice.filter((_, idx) => action.keepMask[idx]);
      if (keptFaces.length >= 2 && new Set(keptFaces).size === 1) stats.yachtAttempts += 1;
    }
    const masked = setKeepMask(state, action.keepMask);
    if (masked.isErr()) throw new Error("setKeepMask failed");
    const rolled = rollDice(masked.value, rng);
    if (rolled.isErr()) throw new Error("Reroll failed");
    return { state: rolled.value.state, rng: rolled.value.nextRng, turnScored: false };
  }
  const scored = scoreCategory(state, action.categoryId);
  if (scored.isErr()) throw new Error("scoreCategory failed");
  return { state: scored.value.state, rng, turnScored: true };
}

function playOneBotGame(profile: PersonalityProfile, seed: number, stats: PersonalityStats): void {
  const created = createGame({
    rule: YACHT_51_PRESET,
    players: [
      {
        id: profile.id,
        name: profile.name,
        controller: { kind: "bot", personalityId: profile.id },
      },
    ],
  });
  if (created.isErr()) throw new Error("Failed to create benchmark game");

  let state = created.value;
  let rng: RandomGenerator = xoroshiro128plus(seed);
  let turnDecisionMs = 0;

  while (state.phase.kind !== "GameOver") {
    const t0 = performance.now();
    const decision = decideBotAction(state, rng, profile);
    turnDecisionMs += performance.now() - t0;
    if (decision.isErr()) throw new Error(`Bot error: ${decision.error.type}`);

    const next = applyBenchmarkAction({
      state,
      rng: decision.value.nextRng,
      action: decision.value.action,
      stats,
    });
    state = next.state;
    rng = next.rng;
    if (next.turnScored) {
      stats.turnLatenciesMs.push(turnDecisionMs);
      stats.turnCount += 1;
      turnDecisionMs = 0;
    }
  }

  const player = state.players[0];
  if (!player) return;
  const breakdown = getPlayerScoreBreakdown(player, state.rule);
  stats.games += 1;
  stats.totalScore += breakdown.total;
  if (breakdown.upperBonus > 0) stats.upperBonusHits += 1;
  if ((player.scoreSheet.scores.yacht ?? 0) > 0) stats.yachtScoredHits += 1;
}

function runBenchmark(): void {
  const allStats: PersonalityStats[] = BOT_PERSONALITY_LIST.map((profile) => ({
    profile,
    games: 0,
    totalScore: 0,
    upperBonusHits: 0,
    yachtScoredHits: 0,
    yachtAttempts: 0,
    turnCount: 0,
    turnLatenciesMs: [],
  }));

  const suiteStart = performance.now();
  for (const stats of allStats) {
    for (let g = 0; g < GAMES_PER_PERSONALITY; g += 1) {
      playOneBotGame(stats.profile, 10000 + g, stats);
    }
  }
  const suiteElapsedMs = performance.now() - suiteStart;

  console.log(
    `\nHeadless Benchmark (${GAMES_PER_PERSONALITY * allStats.length} games total on ${YACHT_51_PRESET.id}) finished in ${(suiteElapsedMs / 1000).toFixed(2)}s\n`,
  );
  console.log(
    "Personality      | AvgScore | UpperBonus% | YachtHit% | Pair/SetKeep/Game | MeanTurn(ms) | P95Turn(ms)",
  );
  console.log(
    "-----------------|----------|-------------|-----------|-------------------|--------------|------------",
  );

  for (const s of allStats) {
    const sortedLat = [...s.turnLatenciesMs].sort((a, b) => a - b);
    const meanLat = sortedLat.reduce((acc, v) => acc + v, 0) / Math.max(1, sortedLat.length);
    const p95Lat = sortedLat[Math.floor(sortedLat.length * 0.95)] ?? 0;

    console.log(
      `${s.profile.id.padEnd(16)} | ${(s.totalScore / s.games).toFixed(1).padStart(8)} | ${((s.upperBonusHits / s.games) * 100).toFixed(1).padStart(10)}% | ${((s.yachtScoredHits / s.games) * 100).toFixed(1).padStart(8)}% | ${(s.yachtAttempts / s.games).toFixed(2).padStart(17)} | ${meanLat.toFixed(2).padStart(12)} | ${p95Lat.toFixed(2).padStart(10)}`,
    );
  }
}

runBenchmark();
