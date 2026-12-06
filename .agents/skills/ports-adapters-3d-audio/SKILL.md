---
name: ports-adapters-3d-audio
description: Implement Imperative Shell boundaries in src/ports/, src/adapters/, and src/store/ for 3D physics dice, Howler.js pitch-varied audio, and bot turn pacing without leaking side effects into the domain core.
---

# Ports, Adapters, 3D Dice & Audio

## When to Use
- Use this skill when designing or modifying `src/ports/`, `src/adapters/`, or Zustand store orchestration (`src/store/`) for 3D dice (`@3d-dice/dice-box` / `@3d-dice/dice-box-threejs`), `Howler.js` sound effects, and bot turn tempo controls.
- Do not use this skill to embed game rules or scoring calculations inside adapters or UI components.

## Required Inputs
- `src/domain/` state machine and action types
- `docs/project-spec.md` Sections 2.1, 2.4, 3.1, and Phase 0 / Phase 3 notes

## Workflow
1. **Keep Dependencies Unidirectional:**
   - `ui/ -> store/ -> adapters/ -> ports/ -> domain/ & bot/`.
   - Define abstract interfaces in `src/ports/` (`DiceVisualPort`, `SoundPort`, and optional tempo/delay port) using domain types only; never leak library-specific types out of `src/adapters/`.
2. **3D Dice Spike & Adapter Selection (Phase 0 Gate):**
   - Test `@3d-dice/dice-box-threejs` Vite bundling compatibility first (supports predetermined roll values so `pure-rand` can drive deterministic outcomes).
   - If Vite bundling or worker/asset loading exhibits friction within ~1 hour, lock `@3d-dice/dice-box` (Babylon.js + Ammo.js, OffscreenCanvas/worker) and inject physics roll outcomes into the core as domain `Action` payloads.
   - Document the chosen library and rationale in `docs/project-spec.md` (and PR thread) immediately after the spike.
3. **Preserve Roll Tray vs Keep Dock Separation:**
   - Treat the 3D canvas strictly as a **Roll Tray** for rolling unkept dice.
   - Synchronize roll completion immediately to the UI **Keep Dock**; keep toggles and category selection live in deterministic store/domain state—never rely on 3D mesh picking for keep state.
4. **Implement `Howler.js` Audio with Micro-Variation:**
   - Separate sound events: cup shake, dice collision, score entry, Yacht celebration.
   - For dice collisions, randomly select from 3–4 short samples and modulate `rate` (`0.90–1.15`) and volume slightly to avoid repetitive robotic playback.
5. **Support Bot Tempo & Skip-3D Controls:**
   - Expose `1x / 2x / 3x` bot turn speed multipliers and a `skip 3D animation` toggle in the store orchestrator so multi-bot matches remain snappy without altering core bot decisions.

## Outputs
- Clean interfaces in `src/ports/`
- Library adapters in `src/adapters/` (`diceBoxAdapter.ts`, `howlerSoundAdapter.ts`)
- Thin Zustand bridge & async bot orchestrator in `src/store/`

## Validation
- `src/domain/` and `src/bot/` compile with zero imports from `ports/`, `adapters/`, `store/`, or `ui/`.
- Manual browser verification confirms 3D Roll Tray and Keep Dock stay 100% synchronized across re-rolls, bot `1x/2x/3x` speeds, and skip-3D mode during a full 2–4 player match.
