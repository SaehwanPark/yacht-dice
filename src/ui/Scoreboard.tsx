import { getPersonalityProfile } from "../bot/index.ts";
import {
  type CategoryDefinition,
  getPlayerScoreBreakdown,
  getScorePreview,
  type PlayerScoreBreakdown,
  type PlayerState,
} from "../domain/index.ts";
import { useGameStore } from "../store/gameStore.ts";

function PlayerHeaderCell(params: { readonly player: PlayerState; readonly isActive: boolean }) {
  const { player, isActive } = params;
  const tag =
    player.controller.kind === "bot"
      ? getPersonalityProfile(player.controller.personalityId).nameKo
      : "나";
  return (
    <th
      className={`px-2 py-2 text-center text-xs font-bold ${
        isActive ? "bg-amber-500/15 text-amber-300" : "text-slate-300"
      }`}
    >
      <div className="truncate">{player.name}</div>
      <div className="text-[10px] font-medium text-slate-400">{tag}</div>
    </th>
  );
}

function ScoreCell(params: {
  readonly scoredValue: number | undefined;
  readonly previewValue: number | undefined;
  readonly canClick: boolean;
  readonly isActivePlayer: boolean;
  readonly onSelect: () => void;
}) {
  if (params.scoredValue !== undefined) {
    return (
      <td className="px-2 py-1.5 text-center text-sm font-semibold text-slate-100">
        {params.scoredValue}
      </td>
    );
  }
  if (params.isActivePlayer && params.previewValue !== undefined) {
    return (
      <td className="px-1 py-1 text-center">
        <button
          type="button"
          disabled={!params.canClick}
          onClick={params.onSelect}
          className={`w-full rounded-md px-2 py-1 text-xs font-bold transition ${
            params.canClick
              ? "cursor-pointer bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-slate-950"
              : "bg-slate-800/70 text-slate-400"
          }`}
        >
          +{params.previewValue}
        </button>
      </td>
    );
  }
  return <td className="px-2 py-1.5 text-center text-xs text-slate-600">-</td>;
}

function CategoryRow(params: {
  readonly category: CategoryDefinition;
  readonly players: readonly PlayerState[];
  readonly activeIndex: number;
  readonly preview: Readonly<Record<string, number>>;
  readonly canHumanScore: boolean;
  readonly onScore: (categoryId: string) => void;
}) {
  const { category, players, activeIndex, preview, canHumanScore, onScore } = params;
  return (
    <tr className="border-t border-slate-800/80 hover:bg-slate-800/30">
      <td className="px-3 py-1.5 text-xs font-medium text-slate-200">{category.labelKo}</td>
      {players.map((player, idx) => (
        <ScoreCell
          key={player.id}
          scoredValue={player.scoreSheet.scores[category.id]}
          previewValue={preview[category.id]}
          canClick={canHumanScore && idx === activeIndex}
          isActivePlayer={idx === activeIndex}
          onSelect={() => onScore(category.id)}
        />
      ))}
    </tr>
  );
}

function ScoreSummaryRows(params: {
  readonly players: readonly PlayerState[];
  readonly threshold: number;
  readonly bonusPoints: number;
  readonly yachtBonusPoints: number;
  readonly breakdowns: readonly PlayerScoreBreakdown[];
}) {
  return (
    <>
      <tr className="border-t border-slate-700 bg-slate-950/50 text-xs">
        <td className="px-3 py-1.5 font-semibold text-slate-300">
          상단 보너스 ({params.threshold}점 이상 +{params.bonusPoints})
        </td>
        {params.breakdowns.map((b, idx) => (
          <td
            key={params.players[idx]?.id ?? idx}
            className="px-2 py-1.5 text-center font-semibold"
          >
            <span className={b.upperBonus > 0 ? "text-emerald-400" : "text-slate-400"}>
              {b.upperSum}/{params.threshold}
              {b.upperBonus > 0 ? ` (+${b.upperBonus})` : ""}
            </span>
          </td>
        ))}
      </tr>
      {params.yachtBonusPoints > 0 && (
        <tr className="border-t border-slate-800/80 text-xs text-amber-300">
          <td className="px-3 py-1.5 font-semibold">보너스 야추 (+{params.yachtBonusPoints})</td>
          {params.breakdowns.map((b, idx) => (
            <td key={params.players[idx]?.id ?? idx} className="px-2 py-1.5 text-center font-bold">
              {b.yachtBonusPoints > 0 ? `+${b.yachtBonusPoints}` : "-"}
            </td>
          ))}
        </tr>
      )}
    </>
  );
}

function ScoreTableHeader(params: {
  readonly players: readonly PlayerState[];
  readonly activeIndex: number;
}) {
  return (
    <thead>
      <tr className="bg-slate-950/60">
        <th className="px-3 py-2 text-xs font-semibold text-slate-400">족보</th>
        {params.players.map((player, idx) => (
          <PlayerHeaderCell key={player.id} player={player} isActive={idx === params.activeIndex} />
        ))}
      </tr>
    </thead>
  );
}

/** Interactive rule-driven scorecard displaying live previews and upper bonus progress. */
export function Scoreboard() {
  const gameState = useGameStore((s) => s.gameState);
  const isRollingVisual = useGameStore((s) => s.isRollingVisual);
  const humanScoreCategory = useGameStore((s) => s.humanScoreCategory);
  if (!gameState) return null;

  const { rule, players, phase } = gameState;
  const activeIndex = phase.kind === "GameOver" ? -1 : phase.activePlayerIndex;
  const canHumanScore =
    players[activeIndex]?.controller.kind === "human" &&
    !isRollingVisual &&
    (phase.kind === "ChoosingKeep" || phase.kind === "ReadyToScore");
  const preview = getScorePreview(gameState);
  const upperCategories = rule.categories.filter((c) => c.section === "upper");
  const lowerCategories = rule.categories.filter((c) => c.section === "lower");
  const breakdowns = players.map((p) => getPlayerScoreBreakdown(p, rule));
  const renderRows = (cats: readonly CategoryDefinition[]) =>
    cats.map((cat) => (
      <CategoryRow
        key={cat.id}
        category={cat}
        players={players}
        activeIndex={activeIndex}
        preview={preview}
        canHumanScore={canHumanScore}
        onScore={(id) => void humanScoreCategory(id)}
      />
    ));

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80">
      <div className="border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-bold text-slate-200">점수판 · {rule.nameKo}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <ScoreTableHeader players={players} activeIndex={activeIndex} />
          <tbody>
            {renderRows(upperCategories)}
            <ScoreSummaryRows
              players={players}
              threshold={rule.config.upperBonusThreshold}
              bonusPoints={rule.config.upperBonusPoints}
              yachtBonusPoints={rule.config.yachtBonusPoints}
              breakdowns={breakdowns}
            />
            {renderRows(lowerCategories)}
            <tr className="border-t-2 border-slate-700 bg-slate-950 text-sm font-extrabold">
              <td className="px-3 py-2.5 text-white">총점</td>
              {breakdowns.map((b, idx) => (
                <td
                  key={players[idx]?.id ?? idx}
                  className="px-2 py-2.5 text-center text-amber-400"
                >
                  {b.total}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
