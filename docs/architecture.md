# Yacht Dice — Technical Architecture & Developer Guide

> 한국어 전체 기획·아키텍처 명세는 [docs/project-spec.md](project-spec.md)를 참고하세요.

## 1. Architecture Overview (Functional Core, Imperative Shell)

Dependencies strictly flow **outward → inward** (`ui/ → store/ → adapters/ → ports/ → domain/ & bot/`):

- **Functional Core (`src/domain/`, `src/bot/`):** 100% pure TypeScript with `Zod`, `neverthrow`, and `pure-rand`. Zero React, DOM, WebGL, `Math.random`, `Date.now`, or thrown exceptions.
- **Port Boundary (`src/ports/`):** Side-effect interfaces (`DiceVisualPort`, `SoundPort`) expressed strictly in domain types.
- **Imperative Shell (`src/adapters/`, `src/store/`, `src/ui/`):** `@3d-dice/dice-box-threejs` WebGL physics tray, `Howler.js` pitch-varied audio, Zustand state/bot-tempo orchestrator, and declarative React + Tailwind UI.

## 2. Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Language & Types | TypeScript (Strict: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`) | Discriminated-union state machine, compile-time exhaustiveness (`exhaustiveCheck`) |
| Validation & FP | `Zod`, `neverthrow`, `pure-rand` | Runtime JSON preset validation, `Result` error flow, seeded deterministic PRNG |
| UI & State | Vite, React, Tailwind CSS, Zustand | Declarative UI, Keep Dock separation, `1x/2x/3x` bot orchestrator, KO/EN i18n |
| 3D & Audio | `@3d-dice/dice-box-threejs`, `Howler.js` | Predetermined 3D physics dice (`Nd6@...`), synthesized WAV collisions with pitch/volume variation |
| Quality & Tests | Biome v2+, Vitest, `fast-check` | Formatting, complexity bounds, property-based contract testing (PBT) |

## 3. Module Structure

```text
src/
├── domain/                 # Pure game state machine, Zod rule schema, evaluators, presets
│   ├── dice.ts             # DieFace (1..6), DiceSet, KeepMask, pure-rand roll helpers
│   ├── errors.ts           # DomainError discriminated union & exhaustiveCheck(never)
│   ├── keepTransitions.ts  # Pure KeepMask toggle/set transitions
│   ├── rules/
│   │   ├── schema.ts       # Zod RulePresetSchema & parseRulePreset
│   │   ├── evaluators.ts   # Category evaluator registry
│   │   └── presets/        # yacht51.json, classicYahtzee.json
│   ├── state.ts            # WaitingRoll | ChoosingKeep | ReadyToScore | GameOver
│   ├── selectors.ts        # Score previews, breakdowns, standings
│   └── transitions.ts      # createGame / rollDice / scoreCategory
├── bot/                    # Rule-independent personality AI core
│   ├── personalities.ts    # 4 personality profiles (Conservative, Gambler, Bonus Hunter, Optimizer)
│   ├── simulation.ts       # Keep-mask deduplication & Monte Carlo EV/variance rollout
│   ├── utility.ts          # Personality utility & sacrifice opportunity-cost scoring
│   ├── reactions.ts        # Bilingual KO/EN personality reactions
│   └── decide.ts           # decideBotAction entry point
├── ports/                  # Side-effect interfaces (DiceVisualPort, SoundPort)
├── adapters/               # 3D dice (diceBoxAdapter/Physics) & Howler audio (howlerSoundAdapter/soundAssets)
├── store/                  # Zustand bridge, locale persistence, bot turn orchestrator
└── ui/                     # Declarative React views, KO/EN i18n dictionaries, and interactive Manual
```

## 4. Development & Verification Scripts

```bash
npm install              # Install dependencies
npm run dev              # Start local Vite dev server
npm run check            # Biome v2 formatting, lint & complexity checks
npm run typecheck        # TypeScript strict type checking (tsc --noEmit)
npm test                 # Vitest + fast-check domain/bot contract tests
npm run build            # Production Vite build
npm run check:release    # Verify package.json, package-lock.json & CHANGELOG.md sync
npm run benchmark:bots   # 1,000-game headless AI self-play benchmark (~5ms/turn avg)
```

## 5. Quality & Release Policies

- **Complexity & Style (`biome.json`):** 2-space indent, max 40 lines per function, max cognitive complexity 15, max 4 parameters, zero `any`.
- **Testing Scope:** Property-based contract tests (`fast-check`) validate `src/domain/` and `src/bot/` public invariants; no brittle UI snapshot or 3D/audio mock tests.
- **Versioning & Changelog:** Enforced by [AGENTS.md](../AGENTS.md) and the CI release check (`npm run check:release`). See [CHANGELOG.md](../CHANGELOG.md) for release history.
