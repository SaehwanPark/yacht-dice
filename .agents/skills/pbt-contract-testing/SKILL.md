---
name: pbt-contract-testing
description: Write low-debt, property-based contract tests with Vitest and fast-check for src/domain/ and src/bot/, enforcing invariants while avoiding brittle UI snapshot or 3D/audio mock tests.
---

# Property-Based Contract Testing

## When to Use
- Use this skill when writing, updating, or refactoring tests for `src/domain/` or `src/bot/`.
- Do not use this skill to add React snapshot tests or mocked `@3d-dice/*` / `Howler` unit tests (prohibited by `docs/project-spec.md` Section 4.3).

## Required Inputs
- Public contracts of `src/domain/` (evaluators, rule schema, state transitions) or `src/bot/` (`decide`, `simulation`)
- `docs/project-spec.md` Section 4.3 testing policy

## Workflow
1. **Target Public Contracts Only:**
   - Test exported domain/bot functions through their public signatures and `Result` values rather than private helpers or internal intermediate state.
2. **Define Reusable `fast-check` Arbitraries:**
   - Build arbitraries for `DieFace` (`fc.integer({ min: 1, max: 6 })`), `DiceSet` (tuple/array of `diceCount`), `KeepMask` (boolean tuple), valid rule presets, and reachable `GameState` values.
3. **Assert Core Domain & Bot Invariants:**
   - **Score evaluators:** non-negative (`score >= 0`), bounded by theoretical max for the category, and **permutation-invariant** (shuffling dice yields the identical score).
   - **51-Rule compatibility:** when 5-of-a-kind compatibility is enabled in rule metadata, any 5-identical roll scores `sum_all` on both `Full House` and `4 of a Kind`.
   - **State machine:** filled categories cannot be scored twice (returns `Err(DomainError)`), roll count never exceeds `config.maxRollsPerTurn`, and completing all categories transitions cleanly to `GameOver`.
   - **Bot decisions:** for any legal non-terminal `GameState`, `decide` only emits legal `KeepMask` toggles during roll/keep phases or an unfilled category id when scoring.
4. **Prune Test Debt Continuously:**
   - Whenever a contract changes, consolidate or delete redundant/coupled tests immediately rather than patching brittle assertions around old behavior.

## Outputs
- Concise, invariant-focused `*.test.ts` / `*.prop.test.ts` suites covering `src/domain/` and `src/bot/`

## Validation
- Run `vitest` and verify all property tests pass deterministically (record any `fast-check` seed on failure so regressions reproduce cleanly).
- Verify zero UI snapshot files (`*.snap`) or 3D/audio mock suites were introduced.
