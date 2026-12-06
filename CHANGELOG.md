# Changelog

All notable changes to `yacht-dice` are documented in this file.

The project follows Semantic Versioning (`MAJOR.MINOR.PATCH` / `a.b.c`):
- **No bump** when a change does not modify the codebase or runtime behavior (docs, comments, harness/CI only).
- **PATCH (`c++`)** for bug fixes and light refinements.
- **MINOR (`b++`, `c=0`)** for changes corresponding to roadmap phase progression.
- **MAJOR (`a++`, `b=0, c=0`)** for major game expansions or major release milestones.

## [1.0.0] - 2026-12-06

### Added
- **Bilingual In-Game Localization (`KO` / `EN`)** ([#10](https://github.com/SaehwanPark/yacht-dice/pull/10), closes [#9](https://github.com/SaehwanPark/yacht-dice/issues/9)): Added full Korean and English UI text resources, bilingual bot personality summaries and reactions, localized score flashes/status messages, URL query (`?lang=ko|en`) support, and live language switching.
- **GitHub Pages Deployment & Interactive Manual** ([#10](https://github.com/SaehwanPark/yacht-dice/pull/10)): Added `.github/workflows/pages.yml` and relative Vite base (`./`) to serve the playable game alongside an interactive KO/EN Manual & Rules modal (`?view=manual`) covering controls, AI personalities, custom rule JSON, and Yacht 51 vs. Classic Yahtzee scoring rules.
- **Concise Bilingual README & Gameplay Screenshot** ([#10](https://github.com/SaehwanPark/yacht-dice/pull/10)): Added English [README.md](README.md) and Korean [README.ko.md](README.ko.md) with gameplay screenshot ([docs/assets/gameplay.png](docs/assets/gameplay.png)), split technical details into [docs/architecture.md](docs/architecture.md), and added this retrospective `CHANGELOG.md`.
- **SemVer & Release Agent Harness** ([#10](https://github.com/SaehwanPark/yacht-dice/pull/10)): Enforced `a.b.c` versioning and `CHANGELOG.md` bookkeeping rules across [AGENTS.md](AGENTS.md), [vertical-slice-pr-workflow](.agents/skills/vertical-slice-pr-workflow/SKILL.md), [PR template](.github/PULL_REQUEST_TEMPLATE.md), and `npm run check:release` in CI.

## [0.1.0] - 2026-12-06

### Added
- **Phase 0 — Project Setup & 3D Bundler Spike** ([#1](https://github.com/SaehwanPark/yacht-dice/pull/1)): Bootstrapped Vite 8, React 19, TypeScript 7 (Strict), Tailwind CSS 4, Biome v2, Vitest 5, `fast-check`, and GitHub Actions CI; evaluated 3D libraries and finalized `@3d-dice/dice-box-threejs`.
- **Phase 1 — Pure Domain Core & Metadata Rule Engine** ([#2](https://github.com/SaehwanPark/yacht-dice/pull/2)): Implemented immutable game state machine (`WaitingRoll | ChoosingKeep | ReadyToScore | GameOver`), `neverthrow` `Result` transitions, `Zod` rule schema, evaluator registry, `yacht51.json` preset, and `fast-check` contract tests.
- **Phase 2 — Personality-Driven AI Bot Engine** ([#3](https://github.com/SaehwanPark/yacht-dice/pull/3)): Built pure `pure-rand` Monte Carlo / exact probability AI with 4 personalities (`Conservative`, `Gambler`, `Bonus Hunter`, `Optimizer`), bot legal-action PBT suite, and 1,000-game headless benchmark (`~5ms/turn` avg).
- **Phase 3 — 3D & Audio Adapters and Playable UI MVP** ([#4](https://github.com/SaehwanPark/yacht-dice/pull/4)): Implemented `DiceVisualPort` / `SoundPort`, `@3d-dice/dice-box-threejs` predetermined roll adapter, `Howler.js` pitch-varied synthesized WAV collision audio, Zustand orchestrator (`1x/2x/3x` tempo & skip-3D toggle), Keep Dock separation, Scoreboard, and Game Over standings modal.
- **Phase 4 — Rule Presets, Custom JSON Import & Polish** ([#5](https://github.com/SaehwanPark/yacht-dice/pull/5)): Added 13-round `classicYahtzee.json` (with `+100` Yahtzee Bonus & Joker rule), custom rule JSON importer, personality bot reactions, and modular/test refactoring.

### Fixed
- **3D Dice Floor Settling & Keep Reliability** ([#7](https://github.com/SaehwanPark/yacht-dice/pull/7), closes [#6](https://github.com/SaehwanPark/yacht-dice/issues/6)): Tuned `baseScale`, removed wall friction, added deterministic physics-step floor alignment guards, `ResizeObserver` sizing, and `try/finally` `isRollingVisual` recovery.
- **StrictMode Canvas Race & Multi-Step Throw Sync** ([#8](https://github.com/SaehwanPark/yacht-dice/pull/8)): Scoped stale mount cleanup to expired canvas elements only and synchronized `throwFinished` evaluation with multi-step `world.step` frames plus final `swapDiceFace` alignment.
