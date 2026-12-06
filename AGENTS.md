# Repository Agents Guide

이 문서는 `yacht-dice` 저장소 전반에 적용되는 핵심 규칙을 담습니다. 상세 기능 명세와 로드맵은 [docs/project-spec.md](docs/project-spec.md)를 기준으로 삼습니다.

## What
- **프로젝트:** 『세계 게임전집 51』 요트 룰 기반 브라우저 싱글+AI 대전 요트 게임(1인 + 성향 봇 1~3인), 메타데이터(JSON) 기반 룰 엔진, 3D 주사위·사운드 연출.
- **아키텍처 경계 (단방향 의존성: 바깥 → 안쪽):**
  - `src/domain/`, `src/bot/` (Functional Core): 순수 TypeScript + `Zod` + `neverthrow` + `pure-rand`. React/DOM/WebGL/`Math.random`/`Date.now`/`throw` 금지.
  - `src/ports/` (Boundary): `DiceVisualPort`, `SoundPort` 등 부수 효과 추상 인터페이스.
  - `src/adapters/`, `src/store/`, `src/ui/` (Imperative Shell): 3D(`@3d-dice/dice-box-threejs`), `Howler.js`, Zustand, React + Tailwind CSS.
- **재사용 스킬 (`.agents/skills/`):**
  - [vertical-slice-pr-workflow](.agents/skills/vertical-slice-pr-workflow/SKILL.md) — 수직 슬라이스 WIP PR 생성·진행·문서 동기화·SemVer 릴리즈·머지 절차
  - [functional-core-rules-engine](.agents/skills/functional-core-rules-engine/SKILL.md) — `src/domain/` 상태 머신·메타데이터 룰 엔진·엄격한 TS/Biome 규칙
  - [yacht-bot-ai-designer](.agents/skills/yacht-bot-ai-designer/SKILL.md) — `src/bot/` 성향별 AI 코어·몬테카를로 시뮬레이션·1,000판 벤치마크
  - [pbt-contract-testing](.agents/skills/pbt-contract-testing/SKILL.md) — `Vitest` + `fast-check` 기반 순수 코어 계약 테스트
  - [ports-adapters-3d-audio](.agents/skills/ports-adapters-3d-audio/SKILL.md) — 3D 주사위/오디오 어댑터, Keep Dock 분리, 봇 템포 제어

## Why
- **코드 수정 없는 룰 확장:** DSL 파서 대신 `Zod` 스키마 + 평가기 레지스트리로 `yacht51.json`, `classicYahtzee.json` 등을 교체 가능하게 유지합니다.
- **불가능한 상태 차단 & 저부채 테스트:** 엄격한 TS 플래그(`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`), `neverthrow` `Result`, `exhaustiveCheck(never)`를 사용하고, 테스트는 `domain/`·`bot/` 공개 계약 PBT에만 집중해 UI 스냅샷/3D Mock 부채를 만들지 않습니다.
- **문서-코드 일치:** 명세·README·스킬·PR 상태 간의 불일치를 남기지 않아 어느 세션에서 이어받아도 즉시 일관된 맥락을 유지합니다.

## How

### 기본 개발 워크플로 (수직 슬라이스 PR 규율)
모든 기능/스파이크/리팩토링 슬라이스는 [vertical-slice-pr-workflow](.agents/skills/vertical-slice-pr-workflow/SKILL.md)와 [PR 템플릿](.github/PULL_REQUEST_TEMPLATE.md)을 따릅니다.
1. `main`에서 짧은 작업 브랜치를 만들고 초기에 **WIP(Draft) PR**을 엽니다.
2. PR 본문에 슬라이스 스코프(**무엇을 / 왜 / 어떻게**)와 체크리스트를 명시합니다.
3. 작업 진척마다 리모트에 푸시하고, 설계 판단·스파이크 결과·벤치마크 수치는 PR 스레드 코멘트로 남깁니다.
4. 완료 전 검증을 통과시키고, 핵심 문서(`docs/project-spec.md`, `docs/architecture.md`, `README.md`, `README.ko.md`, `AGENTS.md`, `CHANGELOG.md`, 관련 스킬)를 코드와 100% 일치하도록 갱신합니다(불일치·비일관성 금지).
5. PR 본문 체크리스트(및 연동된 이슈 포스트가 있다면 함께)를 갱신한 뒤 `main`에 머지하고 임시 브랜치(로컬/리모트)를 삭제합니다.

### 버전 관리 (`a.b.c` SemVer) · CHANGELOG · 릴리즈 규율 (필수)
모든 수직 슬라이스는 PR 머지 전 다음 `a.b.c` 규칙으로 버전 변경 여부를 판정하고 `CHANGELOG.md`를 북키핑합니다:
1. **코드베이스 또는 런타임 동작의 수정이 없는 경우** (문서·주석·CI·하네스 전용 변경): **버전업 없음** (`package.json` 유지). 필요 시 `CHANGELOG.md`만 보완합니다.
2. **버그픽스 및 가벼운 수정:** `PATCH` 증가 (`c++`).
3. **로드맵의 페이즈 진행에 상응하는 변화:** `MINOR` 증가 (`b++`, `c = 0`).
4. **게임을 대폭 확장하거나 메이저 릴리즈 수준의 변화:** `MAJOR` 증가 (`a++`, `b = 0`, `c = 0`).
- 버전이 올라가는 모든 PR은 `package.json`, `package-lock.json`, `CHANGELOG.md`를 함께 갱신해 `npm run check:release`를 통과해야 하며, `main` 머지 직후 해당 버전의 GitHub Release(`v<a.b.c>`)를 발행합니다.

### 검증 및 품질 게이트
- Phase 0에서 Vite + React + TypeScript + Biome(v2+) + Vitest 툴체인과 GitHub Actions CI가 고정되었습니다.
- 모든 PR 머지 전 다음 다섯 게이트를 통과해야 합니다:
  - 포맷/린트/복잡도(2스페이스, 함수 최대 40줄·인지 복잡도 15·매개변수 4개): `npm run check` (`biome check .`)
  - 타입 체크(`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`): `npm run typecheck` (`tsc --noEmit`)
  - 도메인/봇 계약 테스트: `npm test` (`vitest run`)
  - 프로덕션 번들 빌드: `npm run build` (`vite build`)
  - 버전/체인지로그 동기화 검증: `npm run check:release` (`node scripts/verify-release-sync.mjs`)
- **주석 원칙:** 코드가 설명하는 "무엇(What)"은 주석으로 적지 않고, 공개 도메인 계약과 비직관적 설계 판단의 "이유(Why)"만 간결한 TSDoc으로 남깁니다.
