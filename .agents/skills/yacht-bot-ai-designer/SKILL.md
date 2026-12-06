---
name: yacht-bot-ai-designer
description: Build and tune rule-independent, personality-driven Yacht Dice bot AI in src/bot/ using pure domain evaluation, pure-rand simulation, and headless self-play benchmarks.
---

# Yacht Bot AI Designer

## When to Use
- Use this skill when implementing or tuning `src/bot/` (`personalities.ts`, `simulation.ts`, `decide.ts`) or running headless bot balance and latency benchmarks.
- Do not use this skill for React bot-turn UI timers or 3D animation orchestration (`src/store/`, `src/adapters/`).

## Required Inputs
- `src/domain/` rule schema, evaluator functions, and `GameState` types
- `pure-rand` RNG instance passed explicitly as a parameter
- Performance and behavior targets from `docs/project-spec.md` Section 2.3 and Phase 2

## Workflow
1. **Enforce Pure Core Isolation:**
   - Import only from `src/domain/` and `pure-rand` (plus optional pure helpers like `remeda`). Never call `Math.random()` or `Date.now()`.
2. **Enumerate Keep Masks & Evaluate via Domain Engine:**
   - For `N` dice (default 5, max $2^5 = 32$ keep masks), evaluate candidate masks over remaining rolls using exact probability or lightweight Monte Carlo rollouts (100–200 simulations per candidate with injected `pure-rand`).
   - Always compute candidate scores by calling `src/domain/rules/evaluators.ts` directly against the active rule metadata so bots adapt automatically to `yacht51`, `classicYahtzee`, or custom presets.
3. **Model `PersonalityProfile` Weight Vectors:**
   - **Conservative (안정 추구형):** prioritizes EV, penalizes outcome variance/failure risk, avoids early zero-point sacrifices.
   - **Gambler (야추 낭만파):** rewards variance and applies a `1.5–2.0x` multiplier to high-ceiling categories (`Yacht`, `Large Straight`).
   - **Bonus Hunter (보너스 집착형):** prioritizes upper-section categories when achieving `face * 3` or better to secure the upper bonus.
   - **Optimizer (기계적 최적화형):** maximizes pure EV adjusted for remaining-turn opportunity cost (sacrificing the lowest expected-value category when forced to take 0).
4. **Benchmark Headless & Guard the 50ms Budget:**
   - Run a headless 1,000-game self-play benchmark script across personalities and rule presets.
   - Verify meaningful separation in average score, upper bonus achievement rate, and Yacht attempt rate.
   - Confirm per-turn decision latency stays `< 50ms`; if a preset or rollout count approaches the budget, profile simulation counts or isolate `src/bot/` into a Web Worker via a port boundary.

## Outputs
- Pure modules in `src/bot/` (`personalities.ts`, `simulation.ts`, `decide.ts`)
- Headless 1,000-game benchmark script and summary metrics (mean score, upper-bonus rate, Yacht attempt rate, p95 turn time)

## Validation
- Property tests verify `decide()` always produces a legal action across arbitrary valid states and rule presets.
- Headless 1,000-game benchmark confirms `< 50ms` turn latency and expected behavioral differentiation across all 4 personalities.
