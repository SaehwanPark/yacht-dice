import { err, ok, type Result } from "neverthrow";
import type { KeepMask } from "./dice.ts";
import type { DomainError } from "./errors.ts";
import type { GameState } from "./state.ts";

/** Toggles keep state for one die index during `ChoosingKeep`. */
export function toggleKeep(state: GameState, dieIndex: number): Result<GameState, DomainError> {
  if (state.phase.kind === "GameOver") {
    return err({ type: "GameAlreadyOver" });
  }
  if (state.phase.kind !== "ChoosingKeep") {
    return err({
      type: "InvalidPhase",
      action: "toggleKeep",
      actualPhase: state.phase.kind,
    });
  }
  const diceCount = state.rule.config.diceCount;
  if (dieIndex < 0 || dieIndex >= diceCount) {
    return err({ type: "InvalidDieIndex", index: dieIndex, diceCount });
  }
  const keepMask = state.phase.keepMask.map((kept, idx) => (idx === dieIndex ? !kept : kept));
  return ok({ ...state, phase: { ...state.phase, keepMask } });
}

/** Replaces the entire KeepMask during `ChoosingKeep` (used by bots and batch updates). */
export function setKeepMask(state: GameState, keepMask: KeepMask): Result<GameState, DomainError> {
  if (state.phase.kind === "GameOver") {
    return err({ type: "GameAlreadyOver" });
  }
  if (state.phase.kind !== "ChoosingKeep") {
    return err({
      type: "InvalidPhase",
      action: "setKeepMask",
      actualPhase: state.phase.kind,
    });
  }
  const expectedLength = state.rule.config.diceCount;
  if (keepMask.length !== expectedLength) {
    return err({
      type: "InvalidKeepMask",
      expectedLength,
      actualLength: keepMask.length,
    });
  }
  return ok({ ...state, phase: { ...state.phase, keepMask: [...keepMask] } });
}
