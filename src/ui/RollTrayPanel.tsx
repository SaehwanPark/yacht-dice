import { useEffect } from "react";
import { type BotTempo, useGameStore } from "../store/gameStore.ts";

const TRAY_CONTAINER_ID = "yacht-roll-tray";

function TempoBar(params: {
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
        봇 3D 생략 {params.skipBot3D ? "ON" : "OFF"}
      </button>
      <button
        type="button"
        onClick={params.onToggleMute}
        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white"
      >
        {params.muted ? "음소거" : "사운드 ON"}
      </button>
      <button
        type="button"
        onClick={params.onReset}
        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:border-rose-500/60 hover:text-rose-300"
      >
        새 매치
      </button>
    </div>
  );
}

function TrayHeaderRow(params: {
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
          <span className="text-sm font-semibold text-white">차례: {params.activePlayerName}</span>
        )}
      </div>
      <TempoBar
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
  readonly errorMessage: string | null;
  readonly statusMessage: string | null;
  readonly canRoll: boolean;
  readonly isRollingVisual: boolean;
  readonly isFirstRoll: boolean;
  readonly rollsLeft: number;
  readonly onRoll: () => void;
}) {
  const buttonLabel = params.isRollingVisual
    ? "굴리는 중..."
    : params.isFirstRoll
      ? "주사위 굴리기"
      : `재굴림 (${params.rollsLeft}회 남음)`;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-xs text-slate-300">
        {params.errorMessage ? (
          <span className="font-semibold text-rose-400">{params.errorMessage}</span>
        ) : (
          <span>{params.statusMessage ?? "주사위를 굴려 턴을 시작하세요."}</span>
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

/**
 * 3D physics Roll Tray container plus turn status, Roll CTA, and bot speed controls.
 */
export function RollTrayPanel() {
  const store = useGameStore();
  const { gameState, isRollingVisual, mountTray, unmountTray } = store;

  useEffect(() => {
    void mountTray(`#${TRAY_CONTAINER_ID}`);
    return () => unmountTray();
  }, [mountTray, unmountTray]);

  if (!gameState) return null;

  const { phase, rule, players } = gameState;
  const activePlayer = phase.kind === "GameOver" ? undefined : players[phase.activePlayerIndex];
  const rollsLeft = rule.config.maxRollsPerTurn - (phase.kind === "GameOver" ? 0 : phase.rollsUsed);
  const allKept = phase.kind === "ChoosingKeep" && phase.keepMask.every((kept) => kept);
  const canRoll =
    activePlayer?.controller.kind === "human" &&
    !isRollingVisual &&
    (phase.kind === "WaitingRoll" || (phase.kind === "ChoosingKeep" && !allKept));
  const roundLabel =
    phase.kind === "GameOver" ? "게임 종료" : `라운드 ${phase.round} / ${rule.categories.length}`;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <TrayHeaderRow
        roundLabel={roundLabel}
        activePlayerName={activePlayer?.name}
        botTempo={store.botTempo}
        skipBot3D={store.skipBot3D}
        muted={store.muted}
        onTempo={store.setBotTempo}
        onToggleSkip={() => store.setSkipBot3D(!store.skipBot3D)}
        onToggleMute={store.toggleMute}
        onReset={store.resetToSetup}
      />
      <div className="relative h-64 w-full overflow-hidden rounded-xl border border-emerald-800/70 bg-gradient-to-br from-emerald-950 via-emerald-900/80 to-slate-950 shadow-inner sm:h-72">
        <div id={TRAY_CONTAINER_ID} className="h-full w-full" />
        <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-slate-950/75 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur">
          남은 굴림: {Math.max(0, rollsLeft)} / {rule.config.maxRollsPerTurn}
        </div>
      </div>
      <TrayFooterRow
        errorMessage={store.errorMessage}
        statusMessage={store.statusMessage}
        canRoll={canRoll}
        isRollingVisual={isRollingVisual}
        isFirstRoll={phase.kind === "WaitingRoll"}
        rollsLeft={rollsLeft}
        onRoll={() => void store.humanRoll()}
      />
    </section>
  );
}
