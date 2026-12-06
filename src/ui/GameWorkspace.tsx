import { useGameStore } from "../store/gameStore.ts";
import { GameOverModal } from "./GameOverModal.tsx";
import { getUiCopy, pickText } from "./i18n.ts";
import { KeepDock } from "./KeepDock.tsx";
import { RollTrayPanel } from "./RollTrayPanel.tsx";
import { Scoreboard } from "./Scoreboard.tsx";
import { UtilityBar } from "./UtilityBar.tsx";

/** Main tabletop layout pairing the 3D Roll Tray + Keep Dock with the live Scoreboard. */
export function GameWorkspace() {
  const locale = useGameStore((s) => s.locale);
  const lastScoreFlash = useGameStore((s) => s.lastScoreFlash);
  const copy = getUiCopy(locale);

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-4 px-4 py-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-extrabold tracking-tight text-white">
            {copy.common.appTitle}
          </h1>
          <UtilityBar />
        </div>
        {lastScoreFlash && (
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                lastScoreFlash.isYacht
                  ? "bg-amber-400 text-slate-950"
                  : "bg-slate-800 text-slate-200"
              }`}
            >
              {lastScoreFlash.isYacht ? "🎉 YACHT! " : ""}
              {copy.score.flashScore(
                lastScoreFlash.playerName,
                pickText(lastScoreFlash.categoryLabel, locale),
                lastScoreFlash.points,
              )}
            </div>
            {lastScoreFlash.reaction && (
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-amber-200">
                {pickText(lastScoreFlash.reaction, locale)}
              </span>
            )}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-6">
          <RollTrayPanel />
          <KeepDock />
        </div>
        <div className="lg:col-span-6">
          <Scoreboard />
        </div>
      </div>

      <GameOverModal />
    </main>
  );
}
