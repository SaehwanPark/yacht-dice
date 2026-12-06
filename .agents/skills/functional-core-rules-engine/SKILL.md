---
name: functional-core-rules-engine
description: Design and implement pure TypeScript domain state machines, Zod-validated JSON rule presets, and evaluator registries under src/domain/ following Functional Core, Imperative Shell.
---

# Functional Core & Metadata Rules Engine

## When to Use
- Use this skill when creating or modifying anything in `src/domain/` (dice primitives, rule schemas, JSON presets, category evaluators, game state machine, or transitions).
- Do not use this skill for 3D rendering, audio, Zustand wiring, or React UI (`src/ports/`, `src/adapters/`, `src/store/`, `src/ui/`).

## Required Inputs
- Rule specification from `docs/project-spec.md` (Section 2.2, Section 3.3, Section 4.1–4.2)
- Target rule preset details (for example, `yacht51.json` or `classicYahtzee.json`)
- Existing `src/domain/` types and `DomainError` definitions

## Architecture & Coding Rules

1. **Zero Side Effects in `src/domain/`:**
   - Never import React, Zustand, DOM/WebGL APIs, `Howler`, `@3d-dice/*`, `Math.random`, or `Date.now`.
   - Pass RNG (`pure-rand`) or roll outcomes explicitly as inputs to transition functions so every transition is deterministic and replayable.
2. **No Exceptions (`throw` Forbidden):**
   - Return `neverthrow` `Result<GameState, DomainError>` from state transitions and validation boundaries.
   - Model `DomainError` as a discriminated union so callers handle invalid actions exhaustively.
3. **Eliminate Impossible States by Construction:**
   - Represent die faces as `1 | 2 | 3 | 4 | 5 | 6` and turn phases as `WaitingRoll | ChoosingKeep | ReadyToScore | GameOver`.
   - Use `exhaustiveCheck(value: never): never` in every `switch` over discriminated unions.
   - Respect strict TypeScript flags: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`.
4. **Metadata-Driven Rules Without a Custom DSL:**
   - Validate JSON rule presets (`config` + `categories`) with `Zod` in `src/domain/rules/schema.ts` and infer TypeScript types from the schema (`z.infer<...>`).
   - Map declarative `condition` (`exact_face`, `n_of_a_kind`, `full_house`, `straight`, `any`) and `scoring` (`sum_matching`, `sum_all`, `fixed_points`) pairs to pure evaluator functions in `src/domain/rules/evaluators.ts`.
   - Consult `references/yacht51-vs-yahtzee-rules.md` before adding or changing category evaluators or config flags.
5. **Biome-Aligned Modularity & Comments:**
   - Keep function bodies concise (<= 35–40 lines), avoid deep nesting, and use an options object when a function needs more than 3–4 parameters.
   - Write short TSDoc (`/** ... */`) only on public domain contracts and non-obvious rule rationale (Why); never narrate obvious code (What).

## Outputs
- Pure modules under `src/domain/` (`dice.ts`, `rules/schema.ts`, `rules/evaluators.ts`, `rules/presets/*.json`, `state.ts`, `transitions.ts`)
- Deterministic `Result<T, DomainError>` transition signatures ready for `src/bot/` and `src/store/`

## Validation
- `tsc --noEmit` passes with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` enabled.
- `biome check` passes with zero complexity, parameter-count, or formatting violations.
- No imports from `ports/`, `adapters/`, `store/`, `ui/`, or browser globals exist inside `src/domain/`.

## References
- [Yacht 51 vs Classic Yahtzee Rule Notes](./references/yacht51-vs-yahtzee-rules.md)
