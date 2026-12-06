# 브라우저 기반 요트(Yacht) 게임 프로젝트 명세서

## 1. 프로젝트 개요 및 핵심 목표

『세계 게임전집 51』 수록 요트 룰을 기본으로 하여 브라우저에서 즉시 플레이할 수 있는 싱글+AI 대전 요트 게임을 구축한다. 핵심 설계 목표는 다음 네 가지다.

* **메타데이터 기반 룰 유연성:** 코드 수정 없이 JSON 메타데이터 교체만으로 『51』 요트, 클래식 야찌(Yahtzee), 커스텀 하우스 룰을 모두 구동한다.
* **룰 독립적 성향 봇 AI:** 봇이 룰 메타데이터를 직접 참조해 의사결정하며, 성향(Personality) 가중치 조합으로 플레이 스타일 차이를 구현한다.
* **모듈 재사용 기반 3D·사운드 연출:** 기존 3D 물리 주사위 및 오디오 라이브러리를 포트/어댑터 뒤에 격리해 재사용하되, 요트에 최적화된 조작감과 타격감을 확보한다.
* **지속 가능한 함수형 아키텍처:** Functional Core, Imperative Shell 원칙과 타입 주도 설계, 저부채 계약 테스트로 리팩토링 비용을 최소화한다.

---

## 2. 기능 명세 (Functional Specification)

### 2.1 게임 구성 및 플레이 UX
* **참가자 구성:** 인간 플레이어 1명 + 봇 1~3명 (총 2~4인). 매치 시작 전 봇 인원수, 각 봇의 성향, 적용할 룰 프리셋을 선택할 수 있다.
* **Keep(킵) 분리 인터랙션:** 3D 캔버스는 주사위를 던지는 **트레이(Roll Tray)** 역할에 집중한다. 굴림이 끝나면 결과가 UI의 **Keep Dock(보관 슬롯)**에 동기화되며, 플레이어는 슬롯을 클릭해 유지할 주사위를 토글한 뒤 남은 개수만 재굴림한다.
* **봇 턴 템포 제어:** 다인 봇 대전의 지루함을 방지하기 위해 **봇 턴 배속(1x / 2x / 3x)** 및 **봇 3D 연출 생략(결과 즉시 반영)** 토글을 제공한다.

### 2.2 메타데이터 기반 룰 엔진
DSL 파서를 직접 만들지 않고, 코드 내 범용 평가 함수(Evaluator) 레지스트리와 JSON 메타데이터를 조합하는 방식을 채택한다.

* **전역 룰 설정 (`config`):** 주사위 개수(기본 5), 턴당 최대 굴림 횟수(기본 3), 상단 섹션 보너스 기준 점수(기본 63) 및 보너스 점수(기본 35), 특수 옵션 플래그(야추의 풀하우스·포카드 상위 호환 허용 여부, 야추 보너스/조커 룰 활성 여부).
* **카테고리 정의 (`categories`):** 각 족보는 `section`(`upper` | `lower`), `condition`(`exact_face`, `n_of_a_kind`, `full_house`, `straight`, `any`), `scoring`(`sum_matching`, `sum_all`, `fixed_points`)의 조합으로 선언된다.

| 족보 (`yacht51.json` 기본값) | 섹션 | 조건 (`condition`) | 배점 (`scoring`) | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| Aces ~ Sixes (1~6) | Upper | `exact_face` (1~6) | `sum_matching` | 합계 63점 이상 시 +35 보너스 |
| Choice | Lower | `any` | `sum_all` | 주사위 5개 총합 |
| 4 of a Kind | Lower | `n_of_a_kind` (n: 4) | `sum_all` | 5동일(야추) 인정 |
| Full House | Lower | `full_house` | `sum_all` | 51 룰 기준 고정 25점 아님, 5동일 인정 |
| Small Straight | Lower | `straight` (length: 4) | `fixed_points` (15) | 연속 4눈 |
| Large Straight | Lower | `straight` (length: 5) | `fixed_points` (30) | 연속 5눈 |
| Yacht | Lower | `n_of_a_kind` (n: 5) | `fixed_points` (50) | 5개 동일 눈 |

### 2.3 성향별 봇 AI
* **공통 의사결정 코어:** 현재 주사위에서 가능한 모든 Keep 마스크(최대 $2^5 = 32$가지)를 대상으로, 남은 굴림에 대해 정확한 확률 계산 또는 경량 몬테카를로 시뮬레이션(조합당 100~200회, `pure-rand` 주입)을 실행한다. 점수 평가는 반드시 도메인 룰 엔진 함수를 직접 호출해 기댓값(EV)과 분산을 산출한다.
* **성향 가중치 벡터 (`PersonalityProfile`):**
  * **안정 추구형 (Conservative):** 기댓값 중시, 분산(실패 리스크) 페널티 적용, 초반 0점 기입 회피.
  * **야추 낭만파 (Gambler):** 분산에 가산점 부여, Yacht·Large Straight 등 고득점 족보 잠재 점수에 1.5~2.0배 가중치.
  * **보너스 집착형 (Bonus Hunter):** 상단 섹션에서 `눈금 × 3` 이상 달성 시 높은 가중치 부여, 상단 보너스 달성을 최우선 목표화.
  * **기계적 최적화형 (Optimizer):** 순수 기댓값 및 남은 턴 대비 기회비용(0점 처리 시 가장 기대 가치가 낮은 족보 희생) 최적화.

### 2.4 3D 주사위 및 사운드
* **3D 주사위 추상화:** `DiceVisualPort` 인터페이스 뒤에 3D 모듈을 격리한다.
  * **확정 구현체 (Phase 0 스파이크 완료):** `@3d-dice/dice-box-threejs` (Three.js + cannon-es). Vite 8 번들링 및 헤드리스 Chrome WebGL 초기화·사전 결정 굴림(`Nd6@...`) 호환성이 검증되어, 코어 `pure-rand` 난수 결과를 3D 물리 트레이와 완전 결정론적으로 연동한다.
  * **초기 후보 비교:** `@3d-dice/dice-box`(Babylon.js + Ammo.js)는 별도 `postinstall` 에셋 복사 스크립트 및 외부 WASM/워커 경로 의존성이 있어, 단일 ESM 번들 및 결정론적 굴림을 지원하는 `@3d-dice/dice-box-threejs`를 최종 채택했다.
* **오디오 (`Howler.js`):** 컵 흔들기·주사위 충돌·점수 기입·야추 달성 등 이벤트별 효과음을 분리한다. 충돌음은 3~4종의 짧은 샘플을 랜덤 선택하고 재생 피치(`rate`: 0.90~1.15)와 볼륨을 미세 변조해 기계적 반복감을 제거한다.

---

## 3. 시스템 아키텍처 및 기술 스택

### 3.1 아키텍처 원칙: Functional Core, Imperative Shell
* **안쪽 계층 (`domain/`, `bot/`):** 프레임워크·DOM·WebGL·전역 난수(`Math.random`)·시간(`Date.now`) 의존성이 0인 순수 TypeScript 함수와 불변 데이터로만 구성한다.
* **경계 (`ports/`):** 3D 주사위 렌더링, 사운드 재생, 봇 연출 지연 등 부수 효과를 인터페이스로 정의한다.
* **바깥 계층 (`adapters/`, `store/`, `ui/`):** 실제 라이브러리 구현체와 React UI가 안쪽 계층을 호출한다. 의존성 화살표는 항상 **바깥 → 안쪽** 단방향만 허용한다.

### 3.2 기술 스택

| 영역 | 기술 스택 | 채택 목적 |
| :--- | :--- | :--- |
| **언어** | **TypeScript (최대 Strict)** | 판별 유니온·리터럴 타입으로 불가능한 게임 상태 원천 차단 |
| **검증 / FP** | **Zod** + **neverthrow** + **pure-rand** (+ 선택적 **remeda**) | 룰 JSON 런타임 검증 및 타입 단일화, `Result` 기반 에러 전파, 시드 기반 결정론적 난수 |
| **빌드 / UI** | **Vite** + **React** + **Tailwind CSS** | 순수 선언형 UI(`UI = f(state)`), 빠른 개발 피드백, CSS 파일 비대화 방지 |
| **상태 브리지** | **Zustand** | 순수 도메인 상태 전이 함수를 React에 연결하고 봇 비동기 턴을 조율하는 얇은 래퍼 |
| **3D / 사운드** | **@3d-dice/dice-box-threejs** + **Howler.js** | Three.js/cannon-es 기반 사전 결정 3D 물리 굴림 및 멀티채널 사운드 모듈 재사용 |
| **테스트** | **Vitest** + **fast-check** | 빠른 실행 속도 + 속성 기반 테스트(PBT)로 적은 코드로 강력한 함수 계약 검증 |
| **린트 / 포맷** | **Biome (v2+)** | 2스페이스 포매팅, import 정렬, 함수 길이·인지 복잡도 규칙 일원화 |

### 3.3 디렉토리 및 모듈 경계

```text
src/
├── domain/                 # [순수 코어] 외부 UI/3D/브라우저 API import 금지
│   ├── dice.ts             # DieFace(1..6), DiceSet, KeepMask 타입 및 순수 유틸
│   ├── errors.ts           # DomainError 판별 유니온 및 exhaustiveCheck(never)
│   ├── keepTransitions.ts  # KeepMask 토글/설정 순수 전이 함수
│   ├── rules/
│   │   ├── schema.ts       # Zod 기반 룰 메타데이터 스키마 & 추론 타입
│   │   ├── evaluators.ts   # 족보별 순수 점수 계산기 레지스트리
│   │   └── presets/        # yacht51.json, classicYahtzee.json 등 룰 프리셋
│   ├── state.ts            # 판별 유니온 기반 게임 상태 머신 타입
│   ├── selectors.ts        # 점수판 집계, 미리보기, 순위 계산 순수 셀렉터
│   ├── transitions.ts      # createGame / rollDice / scoreCategory 순수 전이 함수
│   └── index.ts            # 도메인 공개 계약 배럴
├── bot/                    # [순수 AI 코어] domain/ 및 pure-rand만 참조
│   ├── personalities.ts    # 성향 프로필 타입 및 4종 프리셋
│   ├── utility.ts          # 성향별 족보 효용·기회비용·최적 족보 선택
│   ├── simulation.ts       # 확률/몬테카를로 기댓값·분산 계산
│   ├── reactions.ts        # 성향별 짧은 대사/이모지 리액션 생성기
│   ├── decide.ts           # 현재 상태에서 Keep 또는 Category 선택
│   └── index.ts            # 봇 공개 계약 배럴
├── ports/                  # 부수 효과 추상 인터페이스 (DiceVisualPort, SoundPort)
│   ├── diceVisual.ts
│   ├── sound.ts
│   └── index.ts
├── adapters/               # 외부 모듈 어댑터 (diceBoxAdapter.ts, diceBoxPhysics.ts, howlerSoundAdapter.ts, soundAssets.ts)
├── store/                  # Zustand 스토어 + 봇 턴 오케스트레이터 (gameStore.ts, botOrchestrator.ts, locale.ts)
└── ui/                     # React 컴포넌트 (SetupScreen, CustomRuleImport, GameWorkspace, RollTrayPanel, KeepDock, Scoreboard, GameOverModal, ManualModal, UtilityBar, DiceFaceGlyph, i18n, manualData)
```

---

## 4. 엔지니어링 정책 및 품질 기준

### 4.1 타입 안전성 및 에러 처리
* **`tsconfig.json` 강제 플래그:** `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitReturns: true`.
* **불가능한 상태 제거:** 주사위 눈은 `1 | 2 | 3 | 4 | 5 | 6`, 턴 상태는 `WaitingRoll | ChoosingKeep | ReadyToScore | GameOver` 판별 유니온으로 정의하고 `switch` 문에 `exhaustiveCheck(never)`를 적용한다.
* **예외 금지:** 도메인 로직에서 `throw`를 사용하지 않고 `neverthrow`의 `Result<T, DomainError>`를 반환한다.

### 4.2 클린 코드, 모듈화 및 포매팅 (`biome.json`)
* **들여쓰기:** 2스페이스(`indentStyle: "space"`, `indentWidth: 2`).
* **크기·복잡도 상한 (`biome.json` 자동 강제):**
  * `noExcessiveLinesPerFunction`: 함수 본문 최대 40줄(`skipBlankLines: true`, 테스트/스크립트 파일 예외).
  * `noExcessiveCognitiveComplexity`: 인지 복잡도 상한 15 설정으로 중첩 분기 억제.
  * `useMaxParams`: 매개변수 최대 4개 제한으로 명시적 옵션 객체 캡슐화 유도.
  * 단일 파일이 하나의 책임을 넘기거나 약 250~300줄에 근접하면 도메인 개념 단위로 분리한다.
* **코멘트 및 TSDoc 원칙:** 코드가 스스로 말하는 "무엇(What)"은 주석으로 쓰지 않는다. **공개 도메인 함수의 계약(전제 조건·반환 의미)**과 **비직관적인 규칙·설계 판단의 "이유(Why)"**에만 간결한 TSDoc(`/** ... */`)을 남긴다.

### 4.3 계약 기반 저부채 테스트 전략
* **테스트 범위 한정:** UI 스냅샷 테스트와 3D/오디오 Mock 테스트는 작성하지 않는다. 테스트는 순수 코어(`domain/`, `bot/`)의 공개 계약 검증에만 집중한다.
* **속성 기반 테스트(PBT) 우선:** 수십 개의 하드코딩된 예시 대신 `fast-check`으로 도메인 불변식을 검증한다.
  * 점수 계산의 비음수성·상한선·주사위 순열 불변성(순서가 달라도 동일 점수).
  * 51 룰 특수 계약(5동일 눈일 때 풀하우스·포카드 점수가 주사위 합과 일치).
  * 상태 전이 불변식(이미 채워진 족보 재기입 불가, 최대 굴림 횟수 초과 불가).
  * 봇 계약(어떠한 유효 상태에서도 합법적인 Keep 마스크 또는 미사용 족보만 반환).
* **테스트 리팩토링 규율:** 도메인 요구사항이나 공개 계약이 변경될 때마다 중복되거나 구현 세부에 결합된 테스트는 과감히 삭제·통합해 테스트 코드가 리팩토링의 족쇄가 되지 않도록 관리한다.

---

## 5. 하이레벨 개발 로드맵

| 단계 | 목표 | 핵심 산출물 | 완료 기준 (Exit Criteria) |
| :--- | :--- | :--- | :--- |
| **Phase 0** ✅<br>기반 세팅 & 스파이크 | 개발 환경 고정 및 3D 모듈 기술 리스크 조기 검증 | Vite + React + TS + Biome + Vitest 보일러플레이트, `@3d-dice/dice-box-threejs` 호환성 스파이크 | `biome check` / `tsc --noEmit` / `vitest run` / `vite build` CI 파이프라인 통과, `@3d-dice/dice-box-threejs` 최종 확정 |
| **Phase 1** ✅<br>순수 도메인 코어 | UI·3D 없이 완전히 동작하는 메타데이터 룰 엔진 및 상태 머신 | `schema.ts`, `evaluators.ts`, `yacht51.json`, `state.ts`, `selectors.ts`, `transitions.ts`, `fast-check` 계약 테스트 | 51 요트 전체 12라운드 게임 루프가 순수 함수 호출만으로 완주 가능하며 모든 불변식 테스트 통과 |
| **Phase 2** ✅<br>성향별 봇 AI 엔진 | 룰 메타데이터 기반 공통 AI 코어 및 4종 성향 밸런싱 | `simulation.ts`, `personalities.ts`, `decide.ts`, 헤드리스 1,000판 자동 대전 벤치마크 스크립트(`scripts/benchmark-bots.ts`) | 성향별 평균 점수·상단 보너스 달성률·야추 시도율 지표에서 의도한 성격 차이 확인, 1턴당 연산 시간 < 50ms (실측 평균 ~5ms, P95 ~10ms) |
| **Phase 3** ✅<br>3D·오디오 어댑터 & 플레이어블 UI | 실제 브라우저에서 플레이 가능한 MVP 완성 | `DiceVisualPort` / `SoundPort` 어댑터, Zustand 스토어, 점수판·Keep Dock·게임 설정 UI, 봇 배속/생략 토글 | 인간 1 + 봇 1~3인 풀 매치 완주 가능, 피치 랜덤화 효과음 적용, 3D 트레이와 Keep Dock 동기화 버그 0건 |
| **Phase 4** ✅<br>룰 확장 & 폴리싱 | 메타데이터 룰 교체 검증 및 UX 마감 | `classicYahtzee.json` 13라운드 프리셋, 커스텀 룰 JSON 불러오기, 봇 리액션, 반응형 레이아웃, 모듈·테스트 리팩토링 | 코드 수정 없이 룰 프리셋 교체 시 점수판·봇 AI가 정상 적응, 테스트 리팩토링 및 최종 코드 위생 점검 완료 |

### 초기 집중 점검 리스크 (Phase 0~2)
1. **3D 주사위 모듈 선택 분기 (Phase 0 확정):** `@3d-dice/dice-box-threejs`의 Vite 8 번들링 및 WebGL 런타임 초기화(`theme_texture: "none"`, `sounds: false`)가 무리 없이 동작함을 확인해 최종 확정했다. 코어의 `pure-rand` 주사위 결과를 `Nd6@...` 사전 결정 굴림 표기로 전달한다.
2. **봇 시뮬레이션 프레임 드랍 방지 (Phase 2 검증 완료):** Keep 마스크 멀티셋 중복 제거 및 100~120회 경량 몬테카를로(1주사위 1리롤은 6전수) 적용 결과, 1,000판 헤드리스 벤치마크에서 턴당 평균 ~5ms·P95 ~10ms로 `< 50ms` 예산 내 동작을 확인해 별도 Web Worker 분리 없이 메인 스레드 순수 호출을 유지한다.