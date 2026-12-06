import type { DieFace } from "../domain/index.ts";

/**
 * Port abstracting the 3D dice Roll Tray renderer.
 * Only handles visual physics playback of predetermined domain outcomes.
 */
export interface DiceVisualPort {
  mount(containerSelector: string): Promise<void>;
  rollPredetermined(outcomes: readonly DieFace[]): Promise<void>;
  clear(): void;
  dispose(): void;
}
