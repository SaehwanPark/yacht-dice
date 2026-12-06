---
name: vertical-slice-pr-workflow
description: Execute the repository's vertical-slice GitHub PR workflow from early WIP PR creation and scope definition (What, Why, How) through incremental pushes, doc synchronization, checklist updates, and clean merge to main.
---

# Vertical Slice PR Workflow

## When to Use
- Use this skill at the start and completion of every vertical slice, feature, spike, or bugfix in `yacht-dice`.
- Do not use this skill for read-only analysis or unbranched local scratch exploration.

## Required Inputs
- Slice goal and exit criteria (mapped to a phase in `docs/project-spec.md` when applicable)
- Target branch name (for example, `feat/phase0-vite-spike` or `feat/domain-rule-engine`)
- Linked GitHub issue number, if one exists

## Workflow

### 1. Branch & Early WIP PR
1. Sync `main` and create a short-lived topic branch:
   ```bash
   git checkout main && git pull --ff-only
   git checkout -b <type>/<short-slice-name>
   ```
2. Make an initial scaffold or planning commit (or empty/minimal commit if starting from a clean slice boundary) and push immediately so a remote tracking branch exists.
3. Open a **WIP / Draft PR** right away using `.github/PULL_REQUEST_TEMPLATE.md` so reviewers and future sessions can see the slice boundary before heavy edits:
   ```bash
   gh pr create --draft --base main --title "WIP: <slice title>" --body-file <pr-body-file>
   ```
4. Ensure the PR description clearly states the slice scope across three required elements:
   - **What (무엇을):** concrete deliverables and module boundaries touched (`domain/`, `bot/`, `ports/`, `adapters/`, `store/`, `ui/`).
   - **Why (왜):** the user/architecture goal, spec phase, or risk this slice resolves.
   - **How (어떻게):** technical approach, key invariants, and verification plan.
   - Include an actionable markdown checklist (`- [ ] ...`) covering implementation, tests, and documentation sync.

### 2. Incremental Progress & PR Thread Hygiene
- Commit and push logical checkpoints to the remote branch as work progresses rather than batching everything at the end.
- Record non-obvious trade-offs, spike outcomes (for example, 3D bundler compatibility findings), benchmark numbers, or scope adjustments as concise comments on the PR thread:
  ```bash
  gh pr comment <pr-number> --body "<concise update>"
  ```
- Keep scope tight; if a new requirement surfaces outside the slice, split it into a follow-up issue or next vertical slice instead of bloating the current PR.

### 3. Pre-Merge Verification, SemVer & Documentation Sync
Before marking the PR ready to merge:
1. Classify the slice under the repository SemVer (`a.b.c`) policy in `AGENTS.md`:
   - No codebase or runtime behavior change (docs/comments/CI/harness only) → **no version bump**.
   - Bug fix or minor refinement → **`c++` (PATCH)**.
   - Roadmap phase progression → **`b++`, `c = 0` (MINOR)**.
   - Major game expansion or major release milestone → **`a++`, `b = 0`, `c = 0` (MAJOR)**.
   - Whenever the version changes, update `package.json`, `package-lock.json` (`npm install --package-lock-only`), and `CHANGELOG.md`.
2. Run all active verification checks (`npm run check`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run check:release`).
3. Audit core project documentation (`docs/project-spec.md`, `docs/architecture.md`, `README.md`, `README.ko.md`, `AGENTS.md`, `CHANGELOG.md`, and affected `.agents/skills/` files) against the actual code and commands. Fix any drift, stale roadmap statuses, or mismatched file paths/flags—zero inconsistency is allowed.
4. Update every checklist item (`- [x]`) in the PR body (and any linked GitHub issue post) to reflect verified completion:
   ```bash
   gh pr edit <pr-number> --body-file <updated-pr-body-file>
   ```

### 4. Ready, Merge, Release & Branch Cleanup
1. Convert the Draft PR to Ready and verify status checks:
   ```bash
   gh pr ready <pr-number>
   gh pr checks <pr-number>
   ```
2. Merge into `main` and delete the temporary remote and local branch:
   ```bash
   gh pr merge <pr-number> --squash --delete-branch
   git checkout main && git pull --ff-only
   ```
   Confirm no stale temporary branch remains locally (`git branch -d <branch>` if needed).
3. If the slice bumped `package.json` version, immediately publish the matching GitHub Release `v<a.b.c>` targeting `main`:
   ```bash
   gh release create v<a.b.c> --target main --title "v<a.b.c>" --notes "<summary from CHANGELOG.md>"
   ```

## Outputs
- Early Draft/WIP PR containing What / Why / How scope and checklist
- Incremental PR thread comments for decisions and verification evidence
- Synchronized core docs with zero spec-to-code drift
- Clean merge into `main` with the temporary branch deleted

## Validation
- `gh pr view <pr-number>` shows updated What/Why/How, checked checklist items, and linked issue updates.
- `git diff` / `docs/project-spec.md` / `docs/architecture.md` / `README.md` / `README.ko.md` / `AGENTS.md` / `CHANGELOG.md` contain no contradictory architecture, command, or file-path claims.
- `npm run check:release` passes and a GitHub Release `v<a.b.c>` exists whenever the version bumped.
- `git branch` and `git branch -r` show the temporary slice branch deleted after merge.
