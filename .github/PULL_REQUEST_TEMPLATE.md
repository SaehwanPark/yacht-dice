## 슬라이스 스코프 (Slice Scope)

### 무엇을 (What)
- 

### 왜 (Why)
- 

### 어떻게 (How)
- 

## 버전 & 체인지로그 판정 (SemVer & Changelog)
- 분류: `변경 없음 (문서/CI/하네스 전용)` | `PATCH (c++: 버그픽스/경미한 수정)` | `MINOR (b++, c=0: 로드맵 페이즈 진행)` | `MAJOR (a++, b=0, c=0: 대폭 확장/메이저 릴리즈)`
- 목표 버전: `vX.Y.Z` (유지 시 현재 버전 표기)

## 연동 이슈 (Linked Issues)
- Closes # (없으면 `N/A`로 표기)

## 진행 체크리스트 (Checklist)
- [ ] WIP PR 스코프(무엇을 / 왜 / 어떻게) 작성 완료
- [ ] SemVer 판정 및 `package.json` / `package-lock.json` / `CHANGELOG.md` 동기화 확인
- [ ] 구현 및 단위/계약 테스트 (`vitest` / `fast-check`) 통과
- [ ] 정적·릴리즈 검증 (`biome check`, `tsc --noEmit`, `vite build`, `npm run check:release`) 통과
- [ ] 핵심 문서 동기화 확인 (`docs/project-spec.md`, `docs/architecture.md`, `README.md`, `README.ko.md`, `AGENTS.md`, `.agents/skills/` 간 불일치 없음)
- [ ] PR 스레드 코멘트 및 PR/이슈 체크리스트 최신화 완료 (버전 변경 시 머지 후 GitHub Release `v<a.b.c>` 발행 포함)
