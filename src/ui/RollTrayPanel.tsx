import { useEffect } from "react";
import type { GameState } from "../domain/index.ts";
import { type BotTempo, type LocalizedText, useGameStore } from "../store/gameStore.ts";
import { getUiCopy, pickText, type UiCopy } from "./i18n.ts";

const TRAY_CONTAINER_ID = "yacht-roll-tray";

function TempoBar(params: {
  readonly copy: UiCopy["tray"];
  readonly botTempo: BotTempo;
  readonly skipBot3D: boolean;
  readonly muted: boolean;
  readonly onTempo: (t: BotTempo) => void;
  readonly onToggleSkip: () => void;
  readonly onToggleMute: () => void;
  readonly onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
        {([1, 2, 3] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => params.onTempo(t)}
            className={`rounded-md px-2 py-1 font-semibold transition ${
              params.botTempo === t
                ? "bg-amber-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {t}x
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={params.onToggleSkip}
        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
          params.skipBot3D
            ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-300"
            : "border-slate-700 bg-slate-950 text-slate-300 hover:text-white"
        }`}
      >
        {params.copy.skipBot3D(params.skipBot3D)}
      </button>
      <button
        type="button"
        onClick={params.onToggleMute}
        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white"
      >
        {params.copy.soundToggle(params.muted)}
      </button>
      <button
        type="button"
        onClick={params.onReset}
        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:border-rose-500/60 hover:text-rose-300"
      >
        {params.copy.newMatch}
      </button>
    </div>
  );
}

function TrayHeaderRow(params: {
  readonly copy: UiCopy["tray"];
  readonly roundLabel: string;
  readonly activePlayerName: string | undefined;
  readonly botTempo: BotTempo;
  readonly skipBot3D: boolean;
  readonly muted: boolean;
  readonly onTempo: (t: BotTempo) => void;
  readonly onToggleSkip: () => void;
  readonly onToggleMute: () => void;
  readonly onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
          {params.roundLabel}
        </span>
        {params.activePlayerName && (
          <span className="text-sm font-semibold text-white">
            {params.copy.activeTurn(params.activePlayerName)}
          </span>
        )}
      </div>
      <TempoBar
        copy={params.copy}
        botTempo={params.botTempo}
        skipBot3D={params.skipBot3D}
        muted={params.muted}
        onTempo={params.onTempo}
        onToggleSkip={params.onToggleSkip}
        onToggleMute={params.onToggleMute}
        onReset={params.onReset}
      />
    </div>
  );
}

function TrayFooterRow(params: {
  readonly copy: UiCopy["tray"];
  readonly errorText: string | null;
  readonly statusText: string | null;
  readonly canRoll: boolean;
  readonly isRollingVisual: boolean;
  readonly isFirstRoll: boolean;
  readonly rollsLeft: number;
  readonly onRoll: () => void;
}) {
  const buttonLabel = params.isRollingVisual
    ? params.copy.rolling
    : params.isFirstRoll
      ? params.copy.rollDice
      : params.copy.reroll(params.rollsLeft);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-xs text-slate-300">
        {params.errorText ? (
          <span className="font-semibold text-rose-400">{params.errorText}</span>
        ) : (
          <span>{params.statusText ?? params.copy.defaultStatus}</span>
        )}
      </div>
      <button
        type="button"
        disabled={!params.canRoll}
        onClick={params.onRoll}
        className={`rounded-xl px-6 py-2.5 text-sm font-bold shadow transition ${
          params.canRoll
            ? "bg-amber-500 text-slate-950 hover:bg-amber-400 active:scale-[0.98]"
            : "cursor-not-allowed bg-slate-800 text-slate-500"
        }`}
      >
        {buttonLabel}
      </button>
    </div>
  );
}

function resolveNotice(text: LocalizedText | null, locale: "ko" | "en"): string | null {
  return text ? pickText(text, locale) : null;
}

function TrayViewport(params: { readonly rollsBadge: string }) {
  return (
    <div className="relative h-64 w-full overflow-hidden rounded-xl border border-emerald-800/70 bg-gradient-to-br from-emerald-950 via-emerald-900/80 to-slate-950 shadow-inner sm:h-72">
      <div id={TRAY_CONTAINER_ID} className="h-full w-full" />
      <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-slate-950/75 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur">
        {params.rollsBadge}
      </div>
    </div>
  );
}

function deriveTrayView(gameState: GameState, isRollingVisual: boolean, copy: UiCopy["tray"]) {
  const { phase, rule, players } = gameState;
  const activePlayer = phase.kind === "GameOver" ? undefined : players[phase.activePlayerIndex];
  const rollsLeft = rule.config.maxRollsPerTurn - (phase.kind === "GameOver" ? 0 : phase.rollsUsed);
  const allKept = phase.kind === "ChoosingKeep" && phase.keepMask.every((kept) => kept);
  const canRoll =
    activePlayer?.controller.kind === "human" &&
    !isRollingVisual &&
    (phase.kind === "WaitingRoll" || (phase.kind === "ChoosingKeep" && !allKept));
  const roundLabel =
    phase.kind === "GameOver"
      ? copy.gameOver
      : copy.roundProgress(phase.round, rule.categories.length);
  return {
    activePlayerName: activePlayer?.name,
    rollsLeft,
    maxRolls: rule.config.maxRollsPerTurn,
    canRoll,
    roundLabel,
    isFirstRoll: phase.kind === "WaitingRoll",
  };
}

/**
 * 3D physics Roll Tray container plus turn status, Roll CTA, and bot speed controls.
 */
export function RollTrayPanel() {
  const store = useGameStore();
  const { gameState, isRollingVisual, mountTray, unmountTray, locale } = store;
  const copy = getUiCopy(locale).tray;

  useEffect(() => {
    void mountTray(`#${TRAY_CONTAINER_ID}`);
    return () => unmountTray();
  }, [mountTray, unmountTray]);

  if (!gameState) return null;
  const view = deriveTrayView(gameState, isRollingVisual, copy);

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <TrayHeaderRow
        copy={copy}
        roundLabel={view.roundLabel}
        activePlayerName={view.activePlayerName}
        botTempo={store.botTempo}
        skipBot3D={store.skipBot3D}
        muted={store.muted}
        onTempo={store.setBotTempo}
        onToggleSkip={() => store.setSkipBot3D(!store.skipBot3D)}
        onToggleMute={store.toggleMute}
        onReset={store.resetToSetup}
      />
      <TrayViewport rollsBadge={copy.rollsRemaining(Math.max(0, view.rollsLeft), view.maxRolls)} />
      <TrayFooterRow
        copy={copy}
        errorText={resolveNotice(store.errorMessage, locale)}
        statusText={resolveNotice(store.statusMessage, locale)}
        canRoll={view.canRoll}
        isRollingVisual={isRollingVisual}
        isFirstRoll={view.isFirstRoll}
        rollsLeft={view.rollsLeft}
        onRoll={() => void store.humanRoll()}
      />
    </section>
  );
}
