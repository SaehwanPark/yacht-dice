import { Howl, Howler } from "howler";
import type { SoundPort } from "../ports/index.ts";
import { createGeneratedSoundBank } from "./soundAssets.ts";

const MIN_COLLISION_RATE = 0.9;
const MAX_COLLISION_RATE = 1.15;

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function makeHowl(src: string, volume = 0.65): Howl {
  return new Howl({ src: [src], format: ["wav"], volume, preload: true });
}

/**
 * Howler.js sound adapter featuring multi-sample collision selection
 * with per-impact pitch (`0.90~1.15`) and volume micro-variation.
 */
export class HowlerSoundAdapter implements SoundPort {
  private muted = false;
  private initialized = false;
  private collisions: Howl[] = [];
  private cupShake: Howl | null = null;
  private keepLock: Howl | null = null;
  private keepRelease: Howl | null = null;
  private scoreEntry: Howl | null = null;
  private yachtFanfare: Howl | null = null;

  private ensureLoaded(): boolean {
    if (typeof window === "undefined") return false;
    if (this.initialized) return true;
    const bank = createGeneratedSoundBank();
    this.collisions = bank.collisions.map((src) => makeHowl(src, 0.7));
    this.cupShake = makeHowl(bank.cupShake, 0.55);
    this.keepLock = makeHowl(bank.keepLock, 0.45);
    this.keepRelease = makeHowl(bank.keepRelease, 0.4);
    this.scoreEntry = makeHowl(bank.scoreEntry, 0.6);
    this.yachtFanfare = makeHowl(bank.yachtFanfare, 0.72);
    this.initialized = true;
    return true;
  }

  playCupShake(): void {
    if (this.muted || !this.ensureLoaded() || !this.cupShake) return;
    const id = this.cupShake.play();
    this.cupShake.rate(randomInRange(0.95, 1.08), id);
  }

  playDiceRollCollision(diceCount: number): void {
    if (this.muted || !this.ensureLoaded() || this.collisions.length === 0) return;
    const hits = Math.max(1, Math.min(5, diceCount));
    for (let i = 0; i < hits; i += 1) {
      const delayMs = 90 + i * 65 + Math.round(randomInRange(0, 35));
      setTimeout(() => {
        if (this.muted) return;
        const sample = this.collisions[Math.floor(Math.random() * this.collisions.length)];
        if (!sample) return;
        const id = sample.play();
        sample.rate(randomInRange(MIN_COLLISION_RATE, MAX_COLLISION_RATE), id);
        sample.volume(randomInRange(0.45, 0.78), id);
      }, delayMs);
    }
  }

  playKeepToggle(kept: boolean): void {
    if (this.muted || !this.ensureLoaded()) return;
    const sound = kept ? this.keepLock : this.keepRelease;
    if (!sound) return;
    const id = sound.play();
    sound.rate(randomInRange(0.96, 1.06), id);
  }

  playScoreEntry(points: number): void {
    if (this.muted || !this.ensureLoaded() || !this.scoreEntry) return;
    const id = this.scoreEntry.play();
    this.scoreEntry.rate(points > 0 ? 1.02 : 0.85, id);
  }

  playYachtCelebration(): void {
    if (this.muted || !this.ensureLoaded() || !this.yachtFanfare) return;
    this.yachtFanfare.play();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof window !== "undefined") {
      Howler.mute(muted);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }
}
