import { useGameStore } from "../store/gameStore.ts";
import { DiceFaceGlyph } from "./DiceFaceGlyph.tsx";

/**
 * Explicit Keep Dock UI separated from the 3D Roll Tray so dice locking
 * remains deterministic and immune to 3D raycast misclicks.
 */
export function KeepDock() {
  const gameState = useGameStore((s) => s.gameState);
  const isRollingVisual = useGameStore((s) => s.isRollingVisual);
  const humanToggleKeep = useGameStore((s) => s.humanToggleKeep);

  if (!gameState || gameState.phase.kind === "GameOver") return null;

  const { phase, rule, players } = gameState;
  const activePlayer = players[phase.activePlayerIndex];
  const isHumanTurn = activePlayer?.controller.kind === "human";
  const hasRolledDice = phase.kind === "ChoosingKeep" || phase.kind === "ReadyToScore";
  const canToggle = isHumanTurn && phase.kind === "ChoosingKeep" && !isRollingVisual;

  const slotCount = rule.config.diceCount;
  const slots = Array.from({ length: slotCount }, (_, idx) => {
    const face = hasRolledDice ? phase.dice[idx] : undefined;
    const kept = hasRolledDice ? Boolean(phase.keepMask[idx]) : false;
    return { idx, face, kept };
  });

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-200">Keep Dock (보관 슬롯)</h2>
        <span className="text-xs text-slate-400">
          {canToggle ? "클릭하여 주사위 유지/해제" : "굴림 결과 동기화 영역"}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {slots.map(({ idx, face, kept }) => (
          <button
            key={idx}
            type="button"
            disabled={!canToggle}
            onClick={() => humanToggleKeep(idx)}
            className={`relative flex min-h-20 flex-col items-center justify-center rounded-xl border p-2 transition ${
              kept
                ? "border-amber-400 bg-amber-500/15 shadow-md shadow-amber-500/10"
                : "border-slate-700 bg-slate-950/80"
            } ${canToggle ? "cursor-pointer hover:border-amber-300" : "cursor-default opacity-85"}`}
          >
            {face ? (
              <DiceFaceGlyph face={face} kept={kept} />
            ) : (
              <span className="text-xs font-medium text-slate-600">대기</span>
            )}
            <span
              className={`mt-1 rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${
                kept ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-400"
              }`}
            >
              {kept ? "KEEP" : `D${idx + 1}`}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
