# Yacht Dice (요트 다이스)

[English](README.md) | **한국어**

『세계 게임전집 51』 수록 요트(Yacht) 룰과 클래식 야찌(Yahtzee), 커스텀 JSON 룰, 성향별 AI 봇 1~3인 대전을 브라우저에서 바로 즐길 수 있는 3D 요트 게임입니다.

- **바로 플레이:** [Yacht Dice 플레이하기 (GitHub Pages)](https://saehwanpark.github.io/yacht-dice/?lang=ko)
- **사용 설명 & 게임 룰:** [매뉴얼 · 룰북 (KO)](https://saehwanpark.github.io/yacht-dice/?view=manual&lang=ko) · [Manual & Rulebook (EN)](https://saehwanpark.github.io/yacht-dice/?view=manual&lang=en)

![Yacht Dice 게임플레이 화면](docs/assets/gameplay.png)

## 주요 특징

- **3D Roll Tray & Keep Dock:** 물리 기반 3D 주사위 트레이와 클릭 오작동 없는 Keep Dock 보관 슬롯을 분리해 정확한 조작감을 제공합니다.
- **성향별 AI 봇 4종:** *안정 추구형*, *야추 낭만파*, *보너스 집착형*, *기계적 최적화형* 봇과 대전하며 배속(`1x/2x/3x`)·연출 생략을 조절할 수 있습니다.
- **메타데이터 기반 룰 프리셋:** 『세계 게임전집 51』 요트, 클래식 야찌, 커스텀 룰 JSON을 코드 수정 없이 즉시 전환합니다.
- **한/영 이중 언어 (`KO` / `EN`):** 게임 내 UI, 봇 리액션, 매뉴얼을 언제든 한국어·영어로 전환할 수 있습니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## 관련 문서

- **기술 아키텍처 및 검증 명령:** [docs/architecture.md](docs/architecture.md)
- **전체 기획·아키텍처 명세서:** [docs/project-spec.md](docs/project-spec.md)
- **변경 이력 (Changelog):** [CHANGELOG.md](CHANGELOG.md)
- **개발 워크플로 및 하네스 규칙:** [AGENTS.md](AGENTS.md)
