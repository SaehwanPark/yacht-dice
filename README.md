# Yacht Dice (`SaehwanPark/yacht-dice`)

『세계 게임전집 51』 수록 요트(Yacht) 룰을 기본으로 하여 브라우저에서 즉시 플레이할 수 있는 **싱글 + 성향별 AI 대전 요트 게임** 프로젝트입니다.

상세 기획 및 아키텍처 명세는 [docs/project-spec.md](docs/project-spec.md)에서 확인할 수 있습니다.

## 핵심 목표

- **메타데이터 기반 룰 유연성:** 코드 수정 없이 JSON 룰 프리셋 교체만으로 『51』 요트, 클래식 야찌(Yahtzee), 커스텀 하우스 룰을 구동합니다.
- **룰 독립적 성향 봇 AI:** 봇이 활성 룰 메타데이터와 도메인 평가기를 직접 참조해 기댓값·분산을 계산하며, 4종의 성향 프로필로 플레이 스타일 차이를 만듭니다.
- **포트/어댑터 기반 3D·사운드 연출:** 3D 물리 주사위(Roll Tray)와 UI Keep Dock을 분리해 조작 정확도를 확보하고, `Howler.js` 피치·볼륨 미세 변조로 타격감을 구현합니다.
- **Functional Core, Imperative Shell:** 순수 TypeScript 코어(`domain/`, `bot/`)와 부수 효과 경계(`ports/`, `adapters/`, `store/`, `ui/`)를 엄격히 분리하고 `fast-check` 계약 테스트로 검증합니다.

## 계획된 기술 스택 및 모듈 구조

> Phase 0~4 로드맵 구현이 완료되었습니다. 아래 아키텍처와 검증 명령으로 즉시 실행·검증할 수 있습니다.

| 영역 | 기술 스택 |
| :--- | :--- |
| 언어 / 타입 | TypeScript (최대 Strict: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`) |
| 검증 / FP | `Zod`, `neverthrow`, `pure-rand` |
| UI / 빌드 | Vite, React, Tailwind CSS, Zustand |
| 3D / 오디오 | `@3d-dice/dice-box-threejs` (Phase 0 스파이크로 확정), `Howler.js` |
| 테스트 / 품질 | Vitest, `fast-check`, Biome (v2+) |

```text
src/
├── domain/     # 순수 게임 상태 머신, Zod 룰 스키마, 족보 평가기, JSON 프리셋
├── bot/        # 성향 프로필 4종, pure-rand 기반 확률/몬테카를로 AI
├── ports/      # DiceVisualPort, SoundPort 등 부수 효과 인터페이스
├── adapters/   # 3D 주사위 / Howler.js 어댑터 구현체
├── store/      # Zustand 상태 브리지 및 봇 턴 템포 오케스트레이터
└── ui/         # React 선언형 UI (Keep Dock, 점수판, 매치 설정, 트레이 오버레이)
```

## 개발 로드맵

| 단계 | 목표 | 주요 산출물 |
| :--- | :--- | :--- |
| **Phase 0** ✅ | 기반 세팅 & 스파이크 | Vite + React + TS + Biome + Vitest 보일러플레이트, `@3d-dice/dice-box-threejs` 호환성 확정 |
| **Phase 1** ✅ | 순수 도메인 코어 | 메타데이터 룰 엔진, 12라운드 상태 머신, `fast-check` 계약 테스트 |
| **Phase 2** ✅ | 성향별 봇 AI 엔진 | 4종 성향 AI 코어, 헤드리스 1,000판 벤치마크(평균 ~5ms/turn, `< 50ms/turn`) |
| **Phase 3** ✅ | 3D·오디오 어댑터 & MVP UI | `DiceVisualPort` / `SoundPort` 어댑터, Keep Dock, 봇 배속(1x/2x/3x)·연출 생략 토글 |
| **Phase 4** ✅ | 룰 확장 & 폴리싱 | `classicYahtzee.json` 프리셋, 커스텀 룰 JSON 불러오기, 봇 리액션, 반응형 레이아웃, 테스트·모듈 리팩토링 |

## 빠른 시작

```bash
npm install
npm run dev
```

## 검증 스크립트

```bash
npm run check      # Biome v2 포맷/린트/복잡도 검사
npm run typecheck  # TypeScript Strict 타입 체크 (tsc --noEmit)
npm test           # Vitest + fast-check 순수 코어 계약 테스트
npm run build          # Vite 프로덕션 번들 빌드
npm run benchmark:bots # 4종 성향 봇 1,000판 헤드리스 벤치마크
```

## 개발 워크플로 (수직 슬라이스 WIP PR)

이 저장소는 모든 수직 슬라이스마다 다음 흐름으로 작업합니다. 자세한 가이드는 [AGENTS.md](AGENTS.md) 및 [vertical-slice-pr-workflow](.agents/skills/vertical-slice-pr-workflow/SKILL.md)를 참고하세요.

1. `main`에서 작업 브랜치를 생성하고 초기에 **WIP(Draft) PR**을 오픈합니다.
2. PR 본문에 **무엇을(What) / 왜(Why) / 어떻게(How)** 스코프와 체크리스트를 작성합니다.
3. 진척에 따라 리모트에 푸시하고, 주요 설계 결정과 검증 내용은 PR 스레드 코멘트로 기록합니다.
4. 구현 완료 후 핵심 문서(`docs/project-spec.md`, `README.md`, `AGENTS.md`, 스킬)를 코드와 불일치 없이 최신화하고, PR/연동 이슈 체크리스트를 갱신한 뒤 `main`에 머지하고 임시 브랜치를 삭제합니다.

## 저장소 내 에이전트 스킬

- [vertical-slice-pr-workflow](.agents/skills/vertical-slice-pr-workflow/SKILL.md)
- [functional-core-rules-engine](.agents/skills/functional-core-rules-engine/SKILL.md)
- [yacht-bot-ai-designer](.agents/skills/yacht-bot-ai-designer/SKILL.md)
- [pbt-contract-testing](.agents/skills/pbt-contract-testing/SKILL.md)
- [ports-adapters-3d-audio](.agents/skills/ports-adapters-3d-audio/SKILL.md)
