import { useGameStore } from "./store/gameStore.ts";
import { GameWorkspace } from "./ui/GameWorkspace.tsx";
import { SetupScreen } from "./ui/SetupScreen.tsx";

export function App() {
  const hasActiveMatch = useGameStore((s) => s.gameState !== null);
  return hasActiveMatch ? <GameWorkspace /> : <SetupScreen />;
}
