import DiceBoxThreeJs from "@3d-dice/dice-box-threejs";
import { useEffect, useRef, useState } from "react";

/**
 * Minimal Phase 0 spike component verifying Vite bundling and predetermined
 * roll integration with `@3d-dice/dice-box-threejs`.
 */
export function App() {
  const boxRef = useRef<DiceBoxThreeJs | null>(null);
  const [status, setStatus] = useState("초기화 중...");
  const [lastRoll, setLastRoll] = useState<string>("-");

  useEffect(() => {
    let active = true;
    const box = new DiceBoxThreeJs("#dice-tray-spike", {
      theme_colorset: "white",
      theme_texture: "none",
      theme_material: "plastic",
      sounds: false,
      baseScale: 90,
    });

    box
      .initialize()
      .then(() => {
        if (!active) return;
        boxRef.current = box;
        setStatus("준비 완료");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatus(`초기화 오류: ${String(error)}`);
      });

    return () => {
      active = false;
      box.clearDice();
    };
  }, []);

  const handleSpikeRoll = async () => {
    if (!boxRef.current) return;
    setStatus("굴리는 중...");
    const result = await boxRef.current.roll("5d6@1,2,3,4,5");
    const values = result?.sets[0]?.rolls.map((die) => die.value).join(", ") ?? "";
    setLastRoll(values);
    setStatus("완료");
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Yacht Dice — Phase 0 3D Spike</h1>
        <span className="rounded bg-slate-800 px-3 py-1 text-sm">{status}</span>
      </header>
      <div
        id="dice-tray-spike"
        className="h-80 w-full rounded-xl border border-slate-700 bg-emerald-950/60"
      />
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={handleSpikeRoll}
          className="rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400"
        >
          사전 결정 굴림 테스트 (5d6@1,2,3,4,5)
        </button>
        <span className="text-sm text-slate-300">결과: {lastRoll}</span>
      </div>
    </main>
  );
}
