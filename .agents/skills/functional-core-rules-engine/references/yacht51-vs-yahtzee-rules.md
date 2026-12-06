# Yacht 51 vs Classic Yahtzee Rule Reference

Use this reference when authoring JSON rule presets (`src/domain/rules/presets/*.json`) or category evaluators (`src/domain/rules/evaluators.ts`).

## Global `config` Parameters (from `docs/project-spec.md`)
- `diceCount`: `5` (default)
- `maxRollsPerTurn`: `3` (default)
- `upperBonusThreshold`: `63` (default)
- `upperBonusPoints`: `35` (default)
- Rule flags:
  - Allow Yacht (5 of a kind) to satisfy Full House and 4 of a Kind (`yacht51`: enabled)
  - Yacht bonus / Joker rule toggle (`yacht51`: disabled; `classicYahtzee`: configurable via metadata flags)

## Default `yacht51.json` Categories (12 Rounds)
| Category | Section | Condition | Scoring | 51-Rule Specifics |
| :--- | :--- | :--- | :--- | :--- |
| Aces ~ Sixes (1..6) | `upper` | `exact_face` (`1..6`) | `sum_matching` | Sum >= 63 awards +35 upper bonus |
| Choice | `lower` | `any` | `sum_all` | Sum of all 5 dice |
| 4 of a Kind | `lower` | `n_of_a_kind` (`n: 4`) | `sum_all` | 5 of a kind (Yacht) counts as valid |
| Full House | `lower` | `full_house` | `sum_all` | Sum of all 5 dice (NOT fixed 25); 5 of a kind counts as valid |
| Small Straight | `lower` | `straight` (`length: 4`) | `fixed_points` (`15`) | Sequence of 4 consecutive faces |
| Large Straight | `lower` | `straight` (`length: 5`) | `fixed_points` (`30`) | Sequence of 5 consecutive faces |
| Yacht | `lower` | `n_of_a_kind` (`n: 5`) | `fixed_points` (`50`) | 5 identical faces |

## Implementation Pitfalls to Guard Against
- **Order independence:** Sort or histogram dice counts before evaluating `straight`, `full_house`, or `n_of_a_kind` so dice order never affects scoring.
- **Full House with 5 of a kind:** Under `yacht51`, `[4, 4, 4, 4, 4]` satisfies `full_house` and scores `20` (`sum_all`), whereas under `classicYahtzee`, `full_house` typically uses `fixed_points: 25` and strict 3+2 unless Joker rules apply. Keep this controlled strictly by JSON metadata flags—never hardcode preset names inside evaluators.
- **Upper bonus calculation:** Always derive upper bonus from `config.upperBonusThreshold` and `config.upperBonusPoints` instead of hardcoding `63` or `35`.
