/** Port abstracting tabletop sound effects and mute control. */
export interface SoundPort {
  playCupShake(): void;
  playDiceRollCollision(diceCount: number): void;
  playKeepToggle(kept: boolean): void;
  playScoreEntry(points: number): void;
  playYachtCelebration(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}
