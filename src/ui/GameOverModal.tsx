import { getStandings } from "../domain/index.ts";
import { useGameStore } from "../store/gameStore.ts";
import { getUiCopy } from "./i18n.ts";

/** Modal displaying final standings and rematch actions when `GameOver` is reached. */
export function GameOverModal() {
  const locale = useGameStore((s) => s.locale);
  const gameState = useGameStore((s) => s.gameState);
  const rematch = useGameStore((s) => s.rematch);
  const resetToSetup = useGameStore((s) => s.resetToSetup);

  if (gameState?.phase.kind !== "GameOver") return null;

  const copy = getUiCopy(locale).gameOver;
  const standings = getStandings(gameState);
  const winnerSet = new Set(gameState.phase.winnerIndices);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-6 shadow-2xl">
        <p className="text-center text-xs font-bold uppercase tracking-widest text-amber-400">
          {copy.badge}
        </p>
        <h2 className="mt-1 text-center text-2xl font-extrabold text-white">{copy.title}</h2>

        <ul className="mt-5 flex flex-col gap-2.5">
          {standings.map((entry) => {
            const isWinner = winnerSet.has(entry.playerIndex);
            return (
              <li
                key={entry.player.id}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                  isWinner ? "border-amber-400 bg-amber-500/15" : "border-slate-800 bg-slate-950/70"
                }`}
              >
                <div>
                  <span className="mr-2 font-extrabold text-amber-400">
                    {copy.rankLabel(entry.rank)}
                  </span>
                  <span className="font-bold text-white">{entry.player.name}</span>
                  <p className="text-xs text-slate-400">
                    {copy.summaryLine({
                      upper: entry.breakdown.upperSum,
                      upperBonus: entry.breakdown.upperBonus,
                      lower: entry.breakdown.lowerSum,
                      yachtBonus: entry.breakdown.yachtBonusPoints,
                    })}
                  </p>
                </div>
                <span className="text-xl font-black text-amber-300">{entry.breakdown.total}</span>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={rematch}
            className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            {copy.rematch}
          </button>
          <button
            type="button"
            onClick={resetToSetup}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            {copy.newSetup}
          </button>
        </div>
      </div>
    </div>
  );
}
