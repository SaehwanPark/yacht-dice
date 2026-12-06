import DiceBoxThreeJs from "@3d-dice/dice-box-threejs";
import type { DieFace } from "../domain/index.ts";
import type { DiceVisualPort } from "../ports/index.ts";
import {
  computeResponsiveBaseScale,
  type DiceBoxInternals,
  patchDiceBoxPhysics,
  settleAndRenderImmediately,
} from "./diceBoxPhysics.ts";

const ROLL_SAFETY_TIMEOUT_MS = 6500;
const FALLBACK_ROLL_MS = 220;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function asInternals(box: DiceBoxThreeJs): DiceBoxInternals {
  return box as unknown as DiceBoxInternals;
}

function syncBoxToContainerSize(box: DiceBoxInternals, host: Element): void {
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (width === 0 || height === 0) return;

  const nextScale = computeResponsiveBaseScale(width, height);
  if (nextScale !== box.baseScale && !box.rolling) {
    box.baseScale = nextScale;
    if (box.DiceFactory) {
      box.DiceFactory.baseScale = nextScale;
      box.DiceFactory.geometries = {};
    }
  }
  box.setDimensions({ x: width / 2, y: height / 2 });
}

/**
 * Adapter wrapping `@3d-dice/dice-box-threejs` behind `DiceVisualPort`.
 * Enforces flat-floor dice settling and falls back cleanly when WebGL is unavailable.
 */
export class DiceBoxThreeJsAdapter implements DiceVisualPort {
  private box: DiceBoxThreeJs | null = null;
  private containerSelector: string | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private mountToken = 0;
  private fallbackMode = false;

  async mount(containerSelector: string): Promise<void> {
    this.mountToken += 1;
    const token = this.mountToken;
    this.teardownResizeObserver();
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
      const baseScale = computeResponsiveBaseScale(host.clientWidth, host.clientHeight);
      const instance = new DiceBoxThreeJs(containerSelector, {
        theme_colorset: "white",
        theme_texture: "none",
        theme_material: "plastic",
        sounds: false,
        shadows: true,
        gravity_multiplier: 650,
        iterationLimit: 4000,
        baseScale,
        strength: 0.9,
      });
      await instance.initialize();
      const internals = asInternals(instance);
      if (token !== this.mountToken) {
        internals.renderer?.domElement?.remove();
        return;
      }
      patchDiceBoxPhysics(internals);
      this.attachResizeObserver(host, internals);
      this.box = instance;
    } catch {
      if (token === this.mountToken) {
        this.box = null;
        this.fallbackMode = true;
      }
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
    let settled = false;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    const rollPromise = box
      .roll(notation)
      .catch(() => undefined)
      .finally(() => {
        settled = true;
      });
    const timeoutPromise = new Promise<void>((resolve) => {
      timerId = setTimeout(resolve, ROLL_SAFETY_TIMEOUT_MS);
    });

    await Promise.race([rollPromise, timeoutPromise]);
    if (timerId !== undefined) clearTimeout(timerId);
    if (!settled && this.box === box) {
      settleAndRenderImmediately(asInternals(box));
    }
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
    this.mountToken += 1;
    this.teardownResizeObserver();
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

  private attachResizeObserver(host: Element, internals: DiceBoxInternals): void {
    if (typeof ResizeObserver === "undefined") return;
    this.resizeObserver = new ResizeObserver(() => {
      syncBoxToContainerSize(internals, host);
    });
    this.resizeObserver.observe(host);
  }

  private teardownResizeObserver(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }
}
