import type { DieFace } from "../domain/index.ts";
import { useGameStore } from "../store/gameStore.ts";
import { DiceFaceGlyph } from "./DiceFaceGlyph.tsx";
import { getUiCopy, type UiCopy } from "./i18n.ts";

function getKeepDockSubtitle(params: {
  readonly copy: UiCopy["keep"];
  readonly isHumanTurn: boolean;
  readonly isRollingVisual: boolean;
  readonly phaseKind: "WaitingRoll" | "ChoosingKeep" | "ReadyToScore";
}): string {
  if (!params.isHumanTurn) return params.copy.botSync;
  if (params.isRollingVisual) return params.copy.rolling;
  if (params.phaseKind === "ChoosingKeep") return params.copy.clickToToggle;
  if (params.phaseKind === "ReadyToScore") return params.copy.readyToScore;
  return params.copy.waitRoll;
}

function KeepSlotContent(params: {
  readonly copy: UiCopy["keep"];
  readonly face: DieFace | undefined;
  readonly kept: boolean;
  readonly isRollingSlot: boolean;
}) {
  if (params.isRollingSlot) {
    return (
      <span className="animate-pulse text-xs font-semibold text-amber-300/80">
        {params.copy.rollingSlot}
      </span>
    );
  }
  if (params.face) {
    return <DiceFaceGlyph face={params.face} kept={params.kept} />;
  }
  return <span className="text-xs font-medium text-slate-600">{params.copy.waitingSlot}</span>;
}

/**
 * Explicit Keep Dock UI separated from the 3D Roll Tray so dice locking
 * remains deterministic and immune to 3D raycast misclicks.
 */
export function KeepDock() {
  const locale = useGameStore((s) => s.locale);
  const gameState = useGameStore((s) => s.gameState);
  const isRollingVisual = useGameStore((s) => s.isRollingVisual);
  const humanToggleKeep = useGameStore((s) => s.humanToggleKeep);

  if (!gameState || gameState.phase.kind === "GameOver") return null;

  const copy = getUiCopy(locale).keep;
  const { phase, rule, players } = gameState;
  const activePlayer = players[phase.activePlayerIndex];
  const isHumanTurn = activePlayer?.controller.kind === "human";
  const hasRolledDice = phase.kind === "ChoosingKeep" || phase.kind === "ReadyToScore";
  const canToggle = isHumanTurn && phase.kind === "ChoosingKeep" && !isRollingVisual;

  const slots = Array.from({ length: rule.config.diceCount }, (_, idx) => {
    const face = hasRolledDice ? phase.dice[idx] : undefined;
    const kept = hasRolledDice ? Boolean(phase.keepMask[idx]) : false;
    return { idx, face, kept, isRollingSlot: isRollingVisual && !kept };
  });

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-200">{copy.title}</h2>
        <span className="text-xs text-slate-400">
          {getKeepDockSubtitle({ copy, isHumanTurn, isRollingVisual, phaseKind: phase.kind })}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {slots.map(({ idx, face, kept, isRollingSlot }) => (
          <button
            key={idx}
            type="button"
            disabled={!canToggle}
            aria-pressed={kept}
            onClick={() => humanToggleKeep(idx)}
            className={`relative flex min-h-20 flex-col items-center justify-center rounded-xl border p-2 transition ${
              kept
                ? "border-amber-400 bg-amber-500/15 shadow-md shadow-amber-500/10"
                : "border-slate-700 bg-slate-950/80"
            } ${canToggle ? "cursor-pointer hover:border-amber-300" : "cursor-default opacity-85"}`}
          >
            <KeepSlotContent copy={copy} face={face} kept={kept} isRollingSlot={isRollingSlot} />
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
