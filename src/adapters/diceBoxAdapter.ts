import DiceBoxThreeJs from "@3d-dice/dice-box-threejs";
import type { DieFace } from "../domain/index.ts";
import type { DiceVisualPort } from "../ports/index.ts";

const ROLL_SAFETY_TIMEOUT_MS = 4500;
const FALLBACK_ROLL_MS = 220;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Adapter wrapping `@3d-dice/dice-box-threejs` behind `DiceVisualPort`.
 * Falls back gracefully when WebGL is unavailable or a roll animation stalls.
 */
export class DiceBoxThreeJsAdapter implements DiceVisualPort {
  private box: DiceBoxThreeJs | null = null;
  private containerSelector: string | null = null;
  private fallbackMode = false;

  async mount(containerSelector: string): Promise<void> {
    this.containerSelector = containerSelector;
    this.fallbackMode = false;
    if (typeof document === "undefined") {
      this.fallbackMode = true;
      return;
    }

    const host = document.querySelector(containerSelector);
    if (!host || host.clientWidth === 0 || host.clientHeight === 0) {
      this.fallbackMode = true;
      return;
    }

    host.innerHTML = "";
    try {
      const instance = new DiceBoxThreeJs(containerSelector, {
        theme_colorset: "white",
        theme_texture: "none",
        theme_material: "plastic",
        sounds: false,
        shadows: true,
        baseScale: 95,
        strength: 1.15,
      });
      await instance.initialize();
      this.box = instance;
    } catch {
      this.box = null;
      this.fallbackMode = true;
    }
  }

  async rollPredetermined(outcomes: readonly DieFace[]): Promise<void> {
    if (outcomes.length === 0) {
      this.clear();
      return;
    }
    if (this.fallbackMode || !this.box) {
      await delay(FALLBACK_ROLL_MS);
      return;
    }
    const notation = `${outcomes.length}d6@${outcomes.join(",")}`;
    const box = this.box;
    await Promise.race([box.roll(notation), delay(ROLL_SAFETY_TIMEOUT_MS)]);
  }

  clear(): void {
    if (!this.box) return;
    try {
      this.box.clearDice();
    } catch {
      // Ignore cleanup errors if canvas was already detached.
    }
  }

  dispose(): void {
    this.clear();
    if (this.containerSelector && typeof document !== "undefined") {
      const host = document.querySelector(this.containerSelector);
      if (host) {
        host.innerHTML = "";
      }
    }
    this.box = null;
    this.containerSelector = null;
  }
}
